import type Phaser from 'phaser';
import { EntityFlag, GUARD_MAX, type RenderArcade, type RenderCharacter, type RenderProjectile, type RenderView, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { defenceState, mountDefenceView, type Fighters } from './defence-view';

/** Shared rig for the defence-view tests: fake scene, two-fighter world, mount helper. */
/** Minimal chainable emitter (on, once, off, emit) that counts its listeners. */
export class Emitter {
  private readonly map = new Map<string, { fn: (...a: unknown[]) => void; once: boolean }[]>();
  on(name: string, fn: (...a: unknown[]) => void): this {
    this.map.set(name, [...(this.map.get(name) ?? []), { fn, once: false }]);
    return this;
  }
  once(name: string, fn: (...a: unknown[]) => void): this {
    this.map.set(name, [...(this.map.get(name) ?? []), { fn, once: true }]);
    return this;
  }
  off(name: string, fn: (...a: unknown[]) => void): this {
    this.map.set(name, (this.map.get(name) ?? []).filter((l) => l.fn !== fn));
    return this;
  }
  emit(name: string, ...args: unknown[]): void {
    const ls = this.map.get(name) ?? [];
    this.map.set(name, ls.filter((l) => !l.once));
    for (const l of ls) l.fn(...args);
  }
  get count(): number {
    let n = 0;
    for (const ls of this.map.values()) n += ls.length;
    return n;
  }
}

export interface Fake {
  kind: string;
  visible: boolean;
  text: string;
  alpha: number;
  x: number;
  y: number;
  destroyed: boolean;
  calls: string[];
  /** The colour of every `fillStyle` since the last `clear` (graphics only). */
  fills: number[];
}

/** A game object whose every setter chains; the ones the view reads back are recorded. */
export function fakeObject(kind: string, made: Fake[]): Fake {
  const o: Fake = { kind, visible: true, text: '', alpha: 1, x: 0, y: 0, destroyed: false, calls: [], fills: [] };
  const record: Record<string, (...a: never[]) => void> = {
    setVisible: (v: boolean) => { o.visible = v; },
    setText: (t: string) => { o.text = t; },
    setAlpha: (a: number) => { o.alpha = a; },
    setPosition: (x: number, y: number) => { o.x = x; o.y = y; },
    clear: () => { o.calls = []; o.fills = []; },
    fillStyle: (c: number) => { o.fills.push(c); },
  };
  const proxy: Fake = new Proxy(o, {
    get(target, key: string) {
      if (key in target) return target[key as keyof Fake];
      if (key === 'destroy') return () => { o.destroyed = true; };
      return (...a: never[]) => {
        record[key]?.(...a);
        if (kind === 'graphics' && key !== 'setDepth') o.calls.push(key);
        return proxy;
      };
    },
  });
  Object.assign(o, { displayWidth: 120, displayHeight: 30, originX: 0.5, originY: 0.5 });
  made.push(proxy);
  return proxy;
}

export function fakeScene(camera = false): { scene: Phaser.Scene; events: Emitter; made: Fake[]; reg: Map<string, unknown> } {
  const events = new Emitter();
  const reg = new Map<string, unknown>();
  const made: Fake[] = [];
  const scene = {
    events,
    registry: { get: (k: string) => reg.get(k), set: (k: string, v: unknown) => reg.set(k, v), remove: (k: string) => reg.delete(k) },
    scale: { width: 1280, height: 720 },
    // No art loaded: views that paint from textures draw their plain stand-ins.
    textures: { exists: () => false },
    ...(camera ? { cameras: { main: { scrollX: 0, scrollY: 0, width: 1280, height: 720, zoom: 1 } } } : {}),
    add: { graphics: () => fakeObject('graphics', made), image: () => fakeObject('image', made), text: () => fakeObject('text', made) },
  } as unknown as Phaser.Scene;
  return { scene, events, made, reg };
}

export const fighter = (id: number, team: number, x: number): RenderCharacter => ({
  id, team, sprite: 'pax', dir: 0, flags: EntityFlag.alive, x, y: 300, px: x, py: 300, w: 80, h: 80, hp: 100, maxHp: 100, restCap: 100,
  element: team === 0 ? 'earth' : 'fire',
});

/** Two fighters (ids 0 and 1), a list of projectiles, and the guard read-outs the test sets. */
export function world(): {
  view: RenderView; fighters: Fighters; chars: RenderCharacter[]; projs: RenderProjectile[]; guard: number[]; guarding: boolean[];
  rooted: boolean[]; setTick: (t: number) => void;
} {
  let tick = 100;
  const chars = [fighter(0, 0, 200), fighter(1, 1, 800)];
  const projs: RenderProjectile[] = [];
  const guard = [GUARD_MAX, GUARD_MAX];
  const guarding = [false, false];
  const rooted = [false, false];
  const arcade = {
    guard: (id: number) => guard[id] ?? 0, guarding: (id: number) => guarding[id] ?? false, rooted: (id: number) => rooted[id] ?? false, stunned: () => false, running: () => false, superJump: () => false,
  } as unknown as RenderArcade;
  const view = {
    get tick() { return tick; },
    arcade: () => arcade,
    forEachCharacter: (visit: (c: RenderCharacter) => void) => { for (const c of chars) visit(c); },
    forEachProjectile: (visit: (p: RenderProjectile) => void) => { for (const p of projs) visit(p); },
  } as unknown as RenderView;
  const images = chars.map((c) => ({
    x: c.x, y: c.y, displayWidth: c.w, displayHeight: c.h, visible: true, texture: { key: 'map:pax' }, frame: { name: 'right0' }, flipX: false,
  }));
  const fighters: Fighters = { peek: (id) => (images[id] ? { image: images[id] as unknown as Phaser.GameObjects.Image } : undefined) };
  return { view, fighters, chars, projs, guard, guarding, rooted, setTick: (t) => { tick = t; } };
}

/** Events with a fresh seq each (the sim numbers a tick's events from 0; the view skips repeats by tick and seq). */
let seq = 0;
export const ev = (kind: number, tick: number, sourceId: number, payload: Record<string, number> = {}): SimEvent =>
  ({ tick, sourceId, kind: kind as SimEvent['kind'], seq: seq++, ...payload });

export function mount(reduceMotion = false, camera = false): ReturnType<typeof world> & ReturnType<typeof fakeScene> & {
  feed: (tick: number, events?: SimEvent[]) => void; frame: () => void; lines: Announcement[];
} {
  const w = world();
  const s = fakeScene(camera);
  const lines: Announcement[] = [];
  const consume = mountDefenceView(s.scene, w.view, (l) => lines.push(l), () => ({ reduceMotion, highContrast: false }), w.fighters);
  return {
    ...w, ...s, lines,
    feed: (tick, events = []) => { w.setTick(tick); consume(events); },
    frame: () => { s.events.emit('postupdate', 0, 16); },
  };
}

export const state = (scene: Phaser.Scene): NonNullable<ReturnType<typeof defenceState>> => {
  const st = defenceState(scene);
  if (!st) throw new Error('not mounted');
  return st;
};
