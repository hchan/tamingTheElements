import type Phaser from 'phaser';
import { EntityFlag, type RenderArcade, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { LOCAL_TWO_KEY } from '../platform/local-side';
import { mountTerrainView, terrainState } from './terrain-view';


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
  scale: number;
  texture: { key: string };
  destroyed: boolean;
  calls: string[];
  depth: number;
  y: number;
  height: number;
  frame: string;
  flipY: boolean;
  fontPx?: number;
}

/** A game object whose every setter chains; graphics record their draw calls (cleared by `clear`). */
export function fakeObject(kind: string, made: Fake[], key = ''): Fake {
  const o: Fake = { kind, visible: true, text: '', alpha: 1, scale: 1, texture: { key }, destroyed: false, calls: [], depth: 0, y: 0, height: 30, frame: '', flipY: false };
  const record: Record<string, (...a: never[]) => void> = {
    setVisible: (v: boolean) => { o.visible = v; },
    setText: (t: string) => { o.text = t; },
    setFontSize: (n: number) => { o.fontPx = n; },
    setAlpha: (a: number) => { o.alpha = a; },
    setDepth: (d: number) => { o.depth = d; },
    setFrame: (f: string) => { o.frame = f; },
    setFlipY: (v: boolean) => { o.flipY = v; },
    setDisplaySize: (_w: number, h: number) => { o.height = h; },
    setScale: (s: number) => { o.scale = s; },
    setTexture: (k: string) => { o.texture = { key: k }; },
    clear: () => { o.calls = []; },
  };
  const proxy: Fake = new Proxy(o, {
    get(target, k: string) {
      if (k in target) return target[k as keyof Fake];
      if (k === 'width') return 100;
      if (k === 'destroy') return () => { o.destroyed = true; };
      return (...a: never[]) => {
        record[k]?.(...a);
        if (kind === 'graphics' && k !== 'setDepth' && k !== 'clear' && k !== 'setAlpha') o.calls.push(k);
        return proxy;
      };
    },
  });
  made.push(proxy);
  return proxy;
}

export function fakeScene(textures: string[] = [], camera: Record<string, unknown> = { midPoint: { x: 960 } }): { scene: Phaser.Scene; events: Emitter; made: Fake[]; setActive: (a: boolean) => void; loads: string[]; layers: { data: number[][]; puts: number[][][] }[]; frames: Map<string, { y: number; h: number }> } {
  const events = new Emitter();
  const made: Fake[] = [];
  const loads: string[] = [];
  /** Atlas sub-frames added, by `texture/frame`: their top row and height. */
  const frames = new Map<string, { y: number; h: number }>();
  const layers: { data: number[][]; puts: number[][][] }[] = [];
  let active = true;
  const reg = new Map<string, unknown>();
  const scene = {
    events,
    cameras: { main: camera },
    scale: { width: 1280, height: 720, displaySize: { width: 1280 }, on: () => undefined, off: () => undefined },
    registry: { get: (k: string) => reg.get(k), set: (k: string, v: unknown) => { reg.set(k, v); } },
    sys: { isActive: () => active },
    textures: {
      exists: (k: string) => textures.includes(k),
      get: (key: string) => ({
        add: (name: string, _source: number, _x: number, y: number, _w: number, h: number) => { frames.set(`${key}/${name}`, { y, h }); },
        has: (name: string) => frames.has(`${key}/${name}`),
      }),
      createCanvas: () => ({ getContext: () => null, refresh: () => undefined }),
      remove: () => undefined,
    },
    load: { image: (k: string) => { loads.push(k); }, start: () => undefined },
    make: {
      tilemap: ({ data }: { data: number[][] }) => {
        const rec = { data, puts: [] as number[][][] };
        layers.push(rec);
        const layer = fakeObject('layer', made);
        Object.assign(layer, { putTilesAt: (d: number[][]) => { rec.puts.push(d); return layer; } });
        return { addTilesetImage: () => ({}), createLayer: () => layer, destroy: () => undefined };
      },
    },
    add: {
      graphics: () => fakeObject('graphics', made),
      text: () => fakeObject('text', made),
      rectangle: (_x: number, y: number, _w: number, h: number) => Object.assign(fakeObject('rectangle', made), { y, height: h }),
      image: (_x: number, y: number, key: string, frame = '') => Object.assign(fakeObject('image', made, key), { y, frame }),
    },
  } as unknown as Phaser.Scene;
  return { scene, events, made, setActive: (a) => { active = a; }, loads, layers, frames };
}

let seq = 0;
export const ev = (kind: number, tick: number, payload: Record<string, number> = {}): SimEvent =>
  ({ tick, sourceId: 0, kind: kind as SimEvent['kind'], seq: seq++, ...payload });

export const BGS = ['bg:fire', 'bg:water', 'bg:earth', 'bg:air'];
export const TILES = 'tilefloor';
export const PAINT = 'arenafloor';
/** Two patches: a 80x80 at (100, 300) and a 120x100 at (500, 320). */
export const PATCHES = [100, 300, 80, 80, 500, 320, 120, 100];

export function mount(opts: { reduceMotion?: boolean; stage?: number; element?: string; x?: number; y?: number; atlas?: boolean; camera?: Record<string, unknown>; patches?: number[]; count?: number; localTwo?: boolean; others?: RenderCharacter[] } = {}) {
  let tick = 100;
  const patches = new Array<number>(20).fill(0);
  (opts.patches ?? PATCHES).forEach((v, i) => { patches[i] = v; });
  const arcade = { stage: opts.stage ?? 1, swapLeft: 0, swapTo: 0, patchCount: opts.count ?? 2, patches } as unknown as RenderArcade;
  const hero = { id: 0, team: 0, flags: EntityFlag.alive, x: opts.x ?? 120 - 40, y: opts.y ?? 340 - 40, w: 80, h: 80, element: opts.element ?? 'fire' } as RenderCharacter;
  const view = {
    get tick() { return tick; },
    arcade: () => arcade,
    forEachCharacter: (visit: (c: RenderCharacter) => void) => { for (const c of [hero, ...(opts.others ?? [])]) visit(c); },
  } as unknown as RenderView;
  const arena = fakeScene(opts.atlas ? [...BGS, TILES, PAINT] : BGS, opts.camera);
  const hud = fakeScene();
  if (opts.localTwo === true) arena.scene.registry.set(LOCAL_TWO_KEY, true);
  const lines: Announcement[] = [];
  const prefs = { reduceMotion: opts.reduceMotion ?? false, highContrast: false };
  const consume = mountTerrainView(arena.scene, hud.scene, view, (l) => lines.push(l), () => prefs);
  const state = (): NonNullable<ReturnType<typeof terrainState>> => {
    const st = terrainState(arena.scene);
    if (!st) throw new Error('not mounted');
    return st;
  };
  return {
    arena, hud, arcade, hero, lines, prefs, state,
    feed: (t: number, events: SimEvent[] = []) => { tick = t; consume(events); },
    frame: (delta = 16) => { arena.events.emit('postupdate', 0, delta); },
  };
}

