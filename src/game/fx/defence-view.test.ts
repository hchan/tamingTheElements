import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import {
  EntityFlag, GUARD_MAX, SimEventKind, SnagEvent, type RenderArcade, type RenderCharacter, type RenderProjectile, type RenderView, type SimEvent,
} from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { CALLOUT_RECTS_KEY, CHIP_RECTS_KEY, POP_RECTS_KEY } from '../hud/arcade-hud';
import { AFTERIMAGE_FADE, BREAK_WORD, FREED_WORD, LINES, PARRY_WORD, POP_TICKS, ROOTED_WORD } from './defence-fx';
import { defenceState, mountDefenceView, type Fighters } from './defence-view';

/** Minimal chainable emitter (on, once, off, emit) that counts its listeners. */
class Emitter {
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

interface Fake {
  kind: string;
  visible: boolean;
  text: string;
  alpha: number;
  x: number;
  y: number;
  destroyed: boolean;
  calls: string[];
}

/** A game object whose every setter chains; the ones the view reads back are recorded. */
function fakeObject(kind: string, made: Fake[]): Fake {
  const o: Fake = { kind, visible: true, text: '', alpha: 1, x: 0, y: 0, destroyed: false, calls: [] };
  const record: Record<string, (...a: never[]) => void> = {
    setVisible: (v: boolean) => { o.visible = v; },
    setText: (t: string) => { o.text = t; },
    setAlpha: (a: number) => { o.alpha = a; },
    setPosition: (x: number, y: number) => { o.x = x; o.y = y; },
    clear: () => { o.calls = []; },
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

function fakeScene(camera = false): { scene: Phaser.Scene; events: Emitter; made: Fake[]; reg: Map<string, unknown> } {
  const events = new Emitter();
  const reg = new Map<string, unknown>();
  const made: Fake[] = [];
  const scene = {
    events,
    registry: { get: (k: string) => reg.get(k), set: (k: string, v: unknown) => reg.set(k, v), remove: (k: string) => reg.delete(k) },
    scale: { width: 1280, height: 720 },
    ...(camera ? { cameras: { main: { scrollX: 0, scrollY: 0, width: 1280, height: 720, zoom: 1 } } } : {}),
    add: { graphics: () => fakeObject('graphics', made), image: () => fakeObject('image', made), text: () => fakeObject('text', made) },
  } as unknown as Phaser.Scene;
  return { scene, events, made, reg };
}

const fighter = (id: number, team: number, x: number): RenderCharacter => ({
  id, team, sprite: 'pax', dir: 0, flags: EntityFlag.alive, x, y: 300, px: x, py: 300, w: 80, h: 80, hp: 100, maxHp: 100, restCap: 100,
  element: team === 0 ? 'earth' : 'fire',
});

/** Two fighters (ids 0 and 1), a list of projectiles, and the guard read-outs the test sets. */
function world(): {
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
    guard: (id: number) => guard[id] ?? 0, guarding: (id: number) => guarding[id] ?? false, rooted: (id: number) => rooted[id] ?? false, stunned: () => false,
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
const ev = (kind: number, tick: number, sourceId: number, payload: Record<string, number> = {}): SimEvent =>
  ({ tick, sourceId, kind: kind as SimEvent['kind'], seq: seq++, ...payload });

function mount(reduceMotion = false, camera = false): ReturnType<typeof world> & ReturnType<typeof fakeScene> & {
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

const state = (scene: Phaser.Scene): NonNullable<ReturnType<typeof defenceState>> => {
  const st = defenceState(scene);
  if (!st) throw new Error('not mounted');
  return st;
};

describe('defence view: guard shield and guard bar', () => {
  it('draws nothing at a full meter, the bar while it refills, and the shield with the bar while guarding', () => {
    const m = mount();
    m.frame();
    expect(state(m.scene)).toMatchObject({ shields: 0, bars: [] });
    m.guard[1] = 400;
    m.frame();
    expect(state(m.scene)).toMatchObject({ shields: 0, bars: [400] });
    m.guarding[0] = true;
    m.frame();
    expect(state(m.scene)).toMatchObject({ shields: 1, bars: [GUARD_MAX, 400] });
    // A benched or dead fighter (or one with no drawn sprite) has neither.
    m.chars[0] = { ...fighter(0, 0, 200), flags: EntityFlag.alive | EntityFlag.benched };
    m.frame();
    expect(state(m.scene)).toMatchObject({ shields: 0, bars: [400] });
  });
});

describe('defence view: dash afterimages and projectile trails', () => {
  it('samples the dasher every 2 ticks into three reused images, then fades them out after the dash', () => {
    const m = mount();
    m.feed(100, [ev(SimEventKind.dashed, 100, 0, { dir: 0 })]);
    m.frame();
    expect(state(m.scene).ghosts).toBe(1);
    for (let t = 101; t <= 112; t++) {
      m.chars[0] = { ...fighter(0, 0, 200 + (t - 100) * 15) };
      m.feed(t);
    }
    m.frame();
    expect(state(m.scene).ghosts).toBe(3);
    const images = m.made.filter((o) => o.kind === 'image');
    expect(images).toHaveLength(3);
    // The newest afterimage sits where the dasher was on the last sampling tick.
    expect(images.map((o) => o.x)).toContain(200 + 12 * 15 - 40); // grown 2x about the feet centre
    m.feed(112 + AFTERIMAGE_FADE);
    m.frame();
    expect(state(m.scene).ghosts).toBe(0);
    // A second dash reuses the same three images.
    m.feed(200, [ev(SimEventKind.dashed, 200, 0, { dir: 0 })]);
    m.frame();
    expect(m.made.filter((o) => o.kind === 'image')).toHaveLength(3);
  });
  it('trails a projectile with three dots 2, 4 and 6 ticks back, restarts a new one, and draws none with reduced motion', () => {
    for (const reduced of [false, true]) {
      const m = mount(reduced);
      m.projs.push({ id: 5, team: 1, sprite: 'fire', dir: 4, x: 700, y: 320, px: 700, py: 320, w: 30, h: 20 });
      for (let t = 101; t <= 108; t++) {
        const p = m.projs[0];
        if (p) p.x -= 20;
        m.feed(t);
        if (t === 103) {
          m.frame();
          expect(state(m.scene).trails).toBe(reduced ? 0 : 1);
        }
      }
      m.frame();
      expect(state(m.scene)).toMatchObject({ trails: reduced ? 0 : 3, projectiles: 1 });
      // The slot is reused by a new projectile after a gap: its trail starts empty.
      m.feed(110);
      m.frame();
      expect(state(m.scene).trails).toBe(0);
    }
  });
});

describe('defence view: parry and guard-break effects', () => {
  it('a parry flashes, pings and pops over the parrier, sparks the reflected projectile and speaks; all expire', () => {
    const m = mount();
    m.projs.push({ id: 7, team: 0, sprite: 'fire', dir: 0, x: 260, y: 320, px: 260, py: 320, w: 30, h: 20 });
    m.feed(100, [ev(SimEventKind.parried, 100, 7, { target: 0, attacker: 1, reflected: 1 })]);
    m.frame();
    expect(state(m.scene)).toMatchObject({ rings: 2, sparks: 20, pops: [PARRY_WORD] });
    expect(m.lines).toEqual([LINES.parryMine]);
    m.feed(100 + POP_TICKS);
    m.frame();
    expect(state(m.scene)).toMatchObject({ rings: 0, sparks: 0, pops: [] });
  });
  it('publishes the live call-out rects for the HUD numbers to avoid, and empties them when the word expires', () => {
    const m = mount();
    m.feed(100, [ev(SimEventKind.parried, 100, 7, { target: 0, attacker: 1, reflected: 0 })]);
    m.frame();
    const rects = m.reg.get(CALLOUT_RECTS_KEY) as { w: number; h: number }[];
    expect(rects.length).toBeGreaterThan(0);
    expect(rects[0]?.w).toBe(120);
    m.feed(100 + POP_TICKS);
    m.frame();
    expect(rects.length).toBe(0);
  });
  it('a guard break shatters into shards, rings and pops GUARD BREAK; a vanished target gets no effect', () => {
    const m = mount();
    m.feed(100, [ev(SimEventKind.guardBroken, 100, 9, { target: 1 }), ev(SimEventKind.guarded, 100, 9, { target: 42 })]);
    m.frame();
    expect(state(m.scene)).toMatchObject({ rings: 1, sparks: 14, pops: [BREAK_WORD] });
    expect(m.lines).toEqual([LINES.breakFoe]);
  });
  it('pools stay bounded: many events reuse four texts, at most 64 sparks and 8 rings', () => {
    const m = mount();
    for (let t = 100; t < 140; t++) {
      m.feed(t, [ev(SimEventKind.guardBroken, t, 9, { target: t % 2 }), ev(SimEventKind.perfectDodge, t, t % 2)]);
    }
    m.frame();
    const st = state(m.scene);
    expect(st.sparks).toBeLessThanOrEqual(64);
    expect(st.rings).toBeLessThanOrEqual(8);
    expect(m.made.filter((o) => o.kind === 'text')).toHaveLength(4);
    expect(m.made.filter((o) => o.kind === 'graphics')).toHaveLength(3);
  });
});

describe('defence view: Snag root (FUN-DESIGN 2.20)', () => {
  it('a rooted fighter gets rope loops while rooted; the rooted event rings and pops ROOTED, freed pops FREE', () => {
    const m = mount();
    m.rooted[1] = true;
    m.feed(100, [ev(SimEventKind.snag, 100, 0, { id: 1, reason: SnagEvent.rooted })]);
    m.frame();
    expect(state(m.scene)).toMatchObject({ roots: 1, rings: 1, pops: [ROOTED_WORD] });
    expect(m.lines.map((l) => l.text)).toEqual(['Enemy rooted.']);
    m.rooted[1] = false;
    m.feed(100 + POP_TICKS, [ev(SimEventKind.snag, 100 + POP_TICKS, 4, { id: 1, reason: SnagEvent.freed })]);
    m.frame();
    expect(state(m.scene)).toMatchObject({ roots: 0, pops: [FREED_WORD] });
    expect(state(m.scene).sparks).toBeGreaterThan(0);
  });
  it('a guarded throw only sparks; an expiry draws nothing', () => {
    const m = mount();
    m.feed(100, [ev(SimEventKind.snag, 100, 1, { id: 0, reason: SnagEvent.guarded }), ev(SimEventKind.snag, 100, 1, { id: 1, reason: SnagEvent.expired })]);
    m.frame();
    expect(state(m.scene)).toMatchObject({ roots: 0, rings: 0, pops: [] });
    expect(state(m.scene).sparks).toBeGreaterThan(0);
    expect(m.lines).toEqual([]);
  });
});

/** The call-out Text for `word` (its y is the bottom edge). */
const calloutY = (m: ReturnType<typeof mount>, word: string): number => {
  const t = m.made.find((o) => o.kind === 'text' && o.text === word);
  if (!t) throw new Error(`no ${word} text`);
  return t.y;
};

describe('defence view: call-outs stay clear of the white pops', () => {
  const parry = (m: ReturnType<typeof mount>): void => {
    m.feed(100, [ev(SimEventKind.parried, 100, 7, { target: 0, attacker: 1, reflected: 0 })]);
    m.frame();
  };
  it('anchors above the drawn (scaled) head, not the sim box: an 80 px fighter at y 300 gives a bottom of 150', () => {
    const m = mount();
    parry(m);
    expect(calloutY(m, PARRY_WORD)).toBeCloseTo(149.05, 1);
  });
  it('a taller fighter never gets a lower call-out than the sim-box anchor gave', () => {
    const m = mount();
    const c = m.chars[0];
    if (c) { c.h = 200; c.y = 300; }
    parry(m);
    expect(calloutY(m, PARRY_WORD)).toBeLessThanOrEqual(300 - 66 - 4);
  });
  it('lifts to 8 px above a pop it would cover, ignores a far one, and ratchets (never drops back)', () => {
    const m = mount();
    m.reg.set(POP_RECTS_KEY, [{ x: 150, y: 100, w: 200, h: 40 }, { x: 900, y: 100, w: 100, h: 40 }]);
    parry(m);
    expect(calloutY(m, PARRY_WORD)).toBe(92);
    m.reg.set(POP_RECTS_KEY, []);
    m.feed(101);
    m.frame();
    expect(calloutY(m, PARRY_WORD)).toBeLessThanOrEqual(92);
  });
  it('a pop elsewhere leaves the anchor alone', () => {
    const m = mount();
    m.reg.set(POP_RECTS_KEY, [{ x: 900, y: 100, w: 100, h: 40 }]);
    parry(m);
    expect(calloutY(m, PARRY_WORD)).toBeCloseTo(149.05, 1);
  });
  it('with a camera, stays under the HUD ceiling (132 at the floor) and under a status chip', () => {
    const m = mount(false, true);
    const c = m.chars[0];
    if (c) c.y = 200;
    parry(m);
    expect(calloutY(m, PARRY_WORD)).toBeGreaterThanOrEqual(132);
    const n = mount(false, true);
    const d = n.chars[0];
    if (d) d.y = 200;
    n.reg.set(CHIP_RECTS_KEY, [[{ x: 180, y: 100, w: 120, h: 40 }], []]);
    parry(n);
    expect(calloutY(n, PARRY_WORD)).toBeGreaterThanOrEqual(144 + 30);
  });
  it('slides sideways within 120 px, keeping the margin, when the ceiling leaves no room above a pop', () => {
    const m = mount(false, true);
    const c = m.chars[0];
    if (c) c.y = 200;
    m.reg.set(POP_RECTS_KEY, [{ x: 180, y: 110, w: 120, h: 60 }]);
    parry(m);
    const t = m.made.find((o) => o.kind === 'text' && o.text === PARRY_WORD);
    expect(t).toBeDefined();
    expect(Math.abs((t?.x ?? 0) - 240)).toBeLessThanOrEqual(120);
    expect(t?.x ?? 0).toBeGreaterThanOrEqual(16 + 60);
  });
  it('without cameras placement still works, and a new round clears the lift', () => {
    const m = mount();
    m.reg.set(POP_RECTS_KEY, [{ x: 150, y: 100, w: 200, h: 40 }]);
    parry(m);
    m.reg.set(POP_RECTS_KEY, []);
    m.feed(200, [ev(SimEventKind.roundStarted, 200, 0)]);
    parry(m);
    expect(calloutY(m, PARRY_WORD)).toBeCloseTo(149.05, 1);
  });
});

describe('defence view: call-out easing, reduced motion and dimming', () => {
  const rooted = (m: ReturnType<typeof mount>, tick: number): void => {
    m.feed(tick, [ev(SimEventKind.snag, tick, 0, { id: 1, reason: SnagEvent.rooted })]);
  };
  const word = (m: ReturnType<typeof mount>, w: string): ReturnType<typeof mount>['made'][number] => {
    const t = m.made.find((o) => o.kind === 'text' && o.text === w);
    if (!t) throw new Error('no ' + w);
    return t;
  };
  it('snaps on the spawn frame, then a lift that appears later eases up over several frames', () => {
    const m = mount();
    rooted(m, 100);
    m.frame();
    const y0 = word(m, ROOTED_WORD).y;
    m.reg.set(POP_RECTS_KEY, [{ x: 600, y: y0 - 60, w: 400, h: 80 }]);
    m.frame();
    const y1 = word(m, ROOTED_WORD).y;
    expect(y1).toBeLessThan(y0);
    for (let k = 0; k < 8; k++) m.frame();
    const y2 = word(m, ROOTED_WORD).y;
    expect(y2).toBeLessThan(y1);
    expect(Math.abs(y2 - (y0 - 68))).toBeLessThan(3);
  });
  it('reduced motion: a later gold pop dims a placed call-out and does not move it', () => {
    const m = mount(true);
    rooted(m, 100);
    m.frame();
    const t = word(m, ROOTED_WORD);
    const y0 = t.y;
    const x0 = t.x;
    m.reg.set(POP_RECTS_KEY, [{ x: x0 - 60, y: y0 - 40, w: 120, h: 50 }]);
    m.frame();
    m.frame();
    expect(t.y).toBe(y0);
    expect(t.x).toBe(x0);
    expect(t.alpha).toBeLessThanOrEqual(0.4);
  });
  it('a new round clears the eased state: the next call-out starts at its natural spot', () => {
    const m = mount();
    m.reg.set(POP_RECTS_KEY, [{ x: 600, y: 100, w: 400, h: 80 }]);
    rooted(m, 100);
    m.frame();
    m.reg.set(POP_RECTS_KEY, []);
    m.feed(200, [ev(SimEventKind.roundStarted, 200, 0)]);
    rooted(m, 200);
    m.frame();
    expect(word(m, ROOTED_WORD).y).toBeCloseTo(150, 0);
  });
});

describe('defence view: heal pulse and frozen rim', () => {
  it('a hp rise draws a pulse with motes (none with reduced motion), says Healed once, and a root draws the ice rim', () => {
    for (const reduceMotion of [false, true]) {
      const m = mount(reduceMotion);
      m.feed(100);
      m.frame();
      const hero = m.chars[0] as RenderCharacter;
      hero.hp -= 20;
      m.feed(101);
      m.frame();
      hero.hp += 10;
      m.feed(102);
      m.frame();
      const st = state(m.scene);
      expect(st.heals).toBe(1);
      expect(st.healMotes > 0).toBe(!reduceMotion);
      expect(m.lines.filter((l) => l.key === 'healed')).toHaveLength(1);
      expect(st.frozenRims).toBe(0);
      m.rooted[0] = true;
      m.frame();
      expect(state(m.scene).frozenRims).toBe(1);
    }
  });
});

describe('defence view: teardown', () => {
  for (const how of ['shutdown', 'destroy']) {
    it(`leaves no listener and no object after the Arena's ${how}`, () => {
      const m = mount();
      m.feed(100, [ev(SimEventKind.dashed, 100, 0), ev(SimEventKind.parried, 100, 0, { target: 1, reflected: 0 })]);
      m.frame();
      // Its own postupdate, shutdown and destroy, and the same three of the clash burst it mounts (clash-view.ts).
      expect(m.events.count).toBe(6);
      m.events.emit(how);
      expect(m.events.count).toBe(0);
      expect(m.made.every((o) => o.destroyed)).toBe(true);
      expect(defenceState(m.scene)).toBeUndefined();
    });
  }
});