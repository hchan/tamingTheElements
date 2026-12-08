import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import type { RenderProjectile, RenderView } from '@core/index';
import { dangerState, mountDangerView } from './danger-view';

type Call = { fn: string; args: number[] };

/** A Graphics that records every method call (chainable); `destroyed` flips on destroy(). */
function fakeGraphics() {
  const calls: Call[] = [];
  const st = { depth: -1, destroyed: false };
  const proxy: unknown = new Proxy({}, {
    get: (_t, fn: string) => (...args: number[]) => {
      if (fn === 'setDepth') st.depth = args[0] as number;
      if (fn === 'destroy') st.destroyed = true;
      calls.push({ fn, args });
      return proxy;
    },
  });
  return { gfx: proxy, calls, st };
}

type Handler = () => void;

/** Minimal scene: an event emitter (on/once/off, chainable) and add.graphics(). */
function fakeScene() {
  const handlers = new Map<string, Handler[]>();
  const g = fakeGraphics();
  let made = 0;
  const events = {
    on: (e: string, h: Handler) => (handlers.set(e, [...(handlers.get(e) ?? []), h]), events),
    once: (e: string, h: Handler) => events.on(e, h),
    off: (e: string, h: Handler) => (handlers.set(e, (handlers.get(e) ?? []).filter((x) => x !== h)), events),
  };
  const scene = { events, add: { graphics: () => (made++, g.gfx) } } as unknown as Phaser.Scene;
  return {
    scene,
    g,
    made: () => made,
    emit: (e: string) => {
      for (const h of handlers.get(e) ?? []) h();
    },
    count: (e: string) => (handlers.get(e) ?? []).length,
  };
}

function fakeView() {
  const v = { tick: 0, list: [] as RenderProjectile[], flags: [] as unknown[] };
  const view = {
    get tick() { return v.tick; },
    forEachProjectile: (cb: (p: RenderProjectile) => void, flag?: unknown) => { v.flags.push(flag); v.list.forEach(cb); },
  } as unknown as RenderView;
  return { v, view };
}

const proj = (id: number, x: number, y: number, w: number, h: number): RenderProjectile => ({ id, x, y, w, h }) as unknown as RenderProjectile;

/** 30x30 box at (100,200): bracket length is 10, each edge has two dashes (0-14, 22-30). */
const DASHES: number[][] = [
  [100, 200, 114, 200], [122, 200, 130, 200], [100, 230, 114, 230], [122, 230, 130, 230],
  [100, 200, 100, 214], [100, 222, 100, 230], [130, 200, 130, 214], [130, 222, 130, 230],
];
const BRACKETS: number[][] = [
  [100, 200, 110, 200], [100, 200, 100, 210], [130, 200, 120, 200], [130, 200, 130, 210],
  [100, 230, 110, 230], [100, 230, 100, 220], [130, 230, 120, 230], [130, 230, 130, 220],
];
const lines = (rows: number[][]): Call[] => rows.map((args) => ({ fn: 'lineBetween', args }));
const boxCalls = (alpha: number): Call[] => [
  { fn: 'fillStyle', args: [0xffffff, 0.08 * alpha] },
  { fn: 'fillRect', args: [100, 200, 30, 30] },
  { fn: 'lineStyle', args: [5, 0x000000, alpha * 0.7] },
  ...lines(DASHES),
  ...lines(BRACKETS),
  { fn: 'lineStyle', args: [2, 0xffffff, alpha * 1] },
  ...lines(DASHES),
  ...lines(BRACKETS),
];

function setup(reduced = false) {
  const s = fakeScene();
  const { v, view } = fakeView();
  let red = reduced;
  mountDangerView(s.scene, view, () => red);
  return { s, v, setReduced: (r: boolean) => (red = r) };
}

describe('mountDangerView', () => {
  it('draws nothing and creates no Graphics while there are no melee boxes', () => {
    const { s, v } = setup();
    s.emit('postupdate');
    expect(s.made()).toBe(0);
    expect(dangerState(s.scene)).toEqual([]);
    expect(v.flags).toEqual([true]);
  });

  it('draws fill, black then white dashed outline and corner brackets at the true box size, depth 0.9', () => {
    const { s, v } = setup();
    v.list = [proj(7, 100, 200, 30, 30)];
    s.emit('postupdate');
    expect(s.made()).toBe(1);
    expect(s.g.st.depth).toBe(0.9);
    const calls = s.g.calls.filter((c) => c.fn !== 'setDepth');
    expect(calls).toEqual([{ fn: 'clear', args: [] }, ...boxCalls(1)]);
    expect(dangerState(s.scene)).toEqual([{ id: 7, x: 100, y: 200, w: 30, h: 30, alpha: 1 }]);
  });

  it('counts age in view ticks from first sight: strong phase pulses, then steady 0.55', () => {
    const { s, v } = setup();
    v.list = [proj(1, 100, 200, 30, 30)];
    const alphaAt = (tick: number): number | undefined => {
      v.tick = tick;
      s.emit('postupdate');
      return dangerState(s.scene)?.[0]?.alpha;
    };
    expect(alphaAt(10)).toBe(1); // age 0
    expect(alphaAt(13)).toBe(0.7); // age 3
    expect(alphaAt(16)).toBe(1); // age 6
    expect(alphaAt(21)).toBe(0.7); // age 11
    expect(alphaAt(22)).toBe(0.55); // age 12
    expect(alphaAt(500)).toBe(0.55);
  });

  it('holds the age while the sim is paused (same tick, same alpha)', () => {
    const { s, v } = setup();
    v.list = [proj(1, 100, 200, 30, 30)];
    v.tick = 5;
    s.emit('postupdate');
    s.emit('postupdate');
    s.emit('postupdate');
    expect(dangerState(s.scene)?.[0]?.alpha).toBe(1);
  });

  it('uses steady alpha under reduced motion, read each frame', () => {
    const { s, v, setReduced } = setup(true);
    v.list = [proj(1, 100, 200, 30, 30)];
    s.emit('postupdate');
    expect(dangerState(s.scene)?.[0]?.alpha).toBe(0.55);
    s.g.calls.length = 0;
    s.emit('postupdate');
    expect(s.g.calls.filter((c) => c.fn !== 'clear')).toEqual(boxCalls(0.55).map((c) => (c.fn === 'fillStyle' ? { fn: 'fillStyle', args: [0xffffff, 0.08 * 0.55] } : c)));
    setReduced(false);
    s.emit('postupdate');
    expect(dangerState(s.scene)?.[0]?.alpha).toBe(1); // age 0 tick 0 in the strong phase
  });

  it('forgets a vanished id so a reused id starts a fresh age', () => {
    const { s, v } = setup();
    v.list = [proj(1, 100, 200, 30, 30)];
    v.tick = 0;
    s.emit('postupdate');
    v.tick = 20;
    s.emit('postupdate');
    expect(dangerState(s.scene)?.[0]?.alpha).toBe(0.55);
    v.list = [];
    v.tick = 21;
    s.emit('postupdate');
    v.list = [proj(1, 100, 200, 30, 30)];
    v.tick = 22;
    s.emit('postupdate');
    expect(dangerState(s.scene)?.[0]?.alpha).toBe(1);
  });

  it('clears the Graphics once the last box is gone and keeps it for reuse', () => {
    const { s, v } = setup();
    v.list = [proj(1, 100, 200, 30, 30)];
    s.emit('postupdate');
    v.list = [];
    s.g.calls.length = 0;
    s.emit('postupdate');
    expect(s.g.calls).toEqual([{ fn: 'clear', args: [] }]);
    expect(s.made()).toBe(1);
    expect(dangerState(s.scene)).toEqual([]);
  });

  it('draws every live box', () => {
    const { s, v } = setup();
    v.list = [proj(1, 100, 200, 30, 30), proj(2, 100, 200, 30, 30)];
    s.emit('postupdate');
    expect(s.g.calls.filter((c) => c.fn === 'fillRect')).toHaveLength(2);
    expect(dangerState(s.scene)?.map((b) => b.id)).toEqual([1, 2]);
  });

  it('tears down on shutdown: unhooks, destroys the Graphics, drops the probe', () => {
    const { s, v } = setup();
    v.list = [proj(1, 100, 200, 30, 30)];
    s.emit('postupdate');
    expect(s.count('postupdate')).toBe(1);
    s.emit('shutdown');
    expect(s.count('postupdate')).toBe(0);
    expect(s.g.st.destroyed).toBe(true);
    expect(dangerState(s.scene)).toBeUndefined();
  });

  it('is only readable after mount', () => {
    expect(dangerState(fakeScene().scene)).toBeUndefined();
  });
});
