import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { createBurst, type BurstSpec } from './super-burst-view';
import { BURST_COLOR } from './super-burst';
import { mute } from './grim-fx';

type Call = { fn: string; args: unknown[] };
type Handler = () => void;

/** A Graphics that records every method call (chainable). */
function rec(): { gfx: Phaser.GameObjects.Graphics; calls: Call[] } {
  const calls: Call[] = [];
  const proxy: unknown = new Proxy({}, {
    get: (_t, fn: string) => (...args: unknown[]) => {
      calls.push({ fn, args });
      return proxy;
    },
  });
  return { gfx: proxy as Phaser.GameObjects.Graphics, calls };
}

function fakeScene() {
  const handlers: Handler[] = [];
  const made: ReturnType<typeof rec>[] = [];
  const scene = {
    add: { graphics: () => { const r = rec(); made.push(r); return r.gfx; } },
    events: {
      on: (_e: string, f: Handler) => { handlers.push(f); },
      off: (_e: string, f: Handler) => { const i = handlers.indexOf(f); if (i >= 0) handlers.splice(i, 1); },
    },
  } as unknown as Phaser.Scene;
  const frame = (): void => { for (const h of [...handlers]) h(); };
  return { scene, made, handlers, frame };
}

const count = (calls: Call[] | undefined, fn: string): number => (calls ?? []).filter((c) => c.fn === fn).length;
const spec = (over: Partial<BurstSpec> = {}): BurstSpec => ({ element: 'water', x: 300, y: 200, from: 10, reduced: false, ...over });

describe('createBurst', () => {
  it('draws nothing and creates no Graphics until started and a frame runs', () => {
    const { scene, made, handlers } = fakeScene();
    const ctl = createBurst(scene, () => 10, 7);
    expect(made).toEqual([]);
    expect(handlers.length).toBe(0);
    expect(ctl.shown()).toBeUndefined();
  });

  it('start hooks postupdate once, even when restarted', () => {
    const { scene, handlers } = fakeScene();
    const ctl = createBurst(scene, () => 10, 7);
    ctl.start(spec());
    ctl.start(spec());
    expect(handlers.length).toBe(1);
  });

  it('creates two Graphics at depth and depth + 0.1, the second additive', () => {
    const { scene, made, frame } = fakeScene();
    const ctl = createBurst(scene, () => 10, 7);
    ctl.start(spec());
    frame();
    expect(made.length).toBe(2);
    expect(made[0]?.calls.find((c) => c.fn === 'setDepth')?.args).toEqual([7]);
    expect(made[1]?.calls.find((c) => c.fn === 'setDepth')?.args).toEqual([7.1]);
    expect(made[1]?.calls.find((c) => c.fn === 'setBlendMode')?.args).toEqual([1]);
    expect(count(made[0]?.calls, 'setBlendMode')).toBe(0);
  });

  it('water at age 0: three unfilled rings, 2 under and 4 glow strokes each, 36 embers, read-out', () => {
    const { scene, made, frame } = fakeScene();
    const ctl = createBurst(scene, () => 10, 7);
    ctl.start(spec());
    frame();
    const under = made[0]?.calls ?? [];
    const glow = made[1]?.calls ?? [];
    expect(count(under, 'clear')).toBe(0); // created this frame, so nothing to clear yet
    expect(count(glow, 'clear')).toBe(0);
    expect(count(under, 'strokePoints')).toBe(6);
    expect(count(glow, 'strokePoints')).toBe(12);
    expect(count(under, 'fillPoints')).toBe(0);
    expect(count(glow, 'fillCircle')).toBe(72);
    expect(count(glow, 'fillStyle')).toBe(72);
    expect(under.filter((c) => c.fn === 'strokePoints').every((c) => c.args[1] === true)).toBe(true);
    // Smoky underlay: black strokes of width 14 then 6, per path.
    const underLines = under.filter((c) => c.fn === 'lineStyle');
    expect(underLines.map((c) => c.args.slice(0, 2))).toEqual([[14, 0], [6, 0], [14, 0], [6, 0], [14, 0], [6, 0]]);
    const glowWidths = glow.filter((c) => c.fn === 'lineStyle').slice(0, 4).map((c) => c.args[0]);
    expect(glowWidths).toEqual([16, 9, 4, 1.5]);
    expect(glow.find((c) => c.fn === 'lineStyle')?.args[1]).toBe(mute(BURST_COLOR.water, 0.75, 0.85));
    expect(ctl.shown()).toEqual({ element: 'water', shape: 'rings', age: 0, paths: 3 });
  });

  it('earth fills its diamonds: softFill stacks 4 layers per filled path on the under Graphics', () => {
    const { scene, made, frame } = fakeScene();
    const ctl = createBurst(scene, () => 10, 7);
    ctl.start(spec({ element: 'earth' }));
    frame();
    expect(ctl.shown()).toEqual({ element: 'earth', shape: 'squares', age: 0, paths: 11 });
    expect(count(made[0]?.calls, 'fillPoints')).toBe(8 * 4);
    expect(count(made[0]?.calls, 'strokePoints')).toBe(11 * 2);
  });

  it('reads age from the tick clock and clears before each redraw', () => {
    const { scene, made, frame } = fakeScene();
    let t = 10;
    const ctl = createBurst(scene, () => t, 7);
    ctl.start(spec());
    frame();
    t = 25;
    frame();
    expect(ctl.shown()?.age).toBe(15);
    expect(count(made[0]?.calls, 'clear')).toBe(1);
    expect(count(made[0]?.calls, 'strokePoints')).toBe(12);
  });

  it('fades alpha with age', () => {
    const { scene, made, frame } = fakeScene();
    let t = 10;
    const ctl = createBurst(scene, () => t, 7);
    ctl.start(spec());
    frame();
    const first = made[1]?.calls.find((c) => c.fn === 'lineStyle')?.args[2] as number;
    expect(first).toBeCloseTo(0.035, 10);
    t = 10 + 45; // age 45 of 60: alpha 0.5
    frame();
    const lines = made[1]?.calls.filter((c) => c.fn === 'lineStyle') ?? [];
    expect(lines[12]?.args[2]).toBeCloseTo(0.035 * 0.5, 10);
  });

  it('reduced motion still draws', () => {
    const { scene, frame } = fakeScene();
    const ctl = createBurst(scene, () => 12, 7);
    ctl.start(spec({ reduced: true }));
    frame();
    expect(ctl.shown()).toEqual({ element: 'water', shape: 'rings', age: 2, paths: 3 });
  });

  it('expires after 60 ticks: clears, unhooks postupdate and reports nothing', () => {
    const { scene, made, handlers, frame } = fakeScene();
    let t = 70;
    const ctl = createBurst(scene, () => t, 7);
    ctl.start(spec());
    frame();
    expect(ctl.shown()?.age).toBe(60);
    const strokesBefore = count(made[0]?.calls, 'strokePoints');
    t = 71;
    frame();
    expect(ctl.shown()).toBeUndefined();
    expect(handlers.length).toBe(0);
    expect(count(made[0]?.calls, 'clear')).toBe(1);
    expect(count(made[0]?.calls, 'strokePoints')).toBe(strokesBefore);
  });

  it('draws nothing before its start tick (negative age) and ends the burst', () => {
    const { scene, made, handlers, frame } = fakeScene();
    const ctl = createBurst(scene, () => 5, 7);
    ctl.start(spec());
    frame();
    expect(ctl.shown()).toBeUndefined();
    expect(made).toEqual([]);
    expect(handlers.length).toBe(0);
  });

  it('dispose unhooks, destroys both Graphics once and stops drawing', () => {
    const { scene, made, handlers, frame } = fakeScene();
    const ctl = createBurst(scene, () => 10, 7);
    ctl.start(spec());
    frame();
    ctl.dispose();
    expect(handlers.length).toBe(0);
    expect(count(made[0]?.calls, 'destroy')).toBe(1);
    expect(count(made[1]?.calls, 'destroy')).toBe(1);
    ctl.dispose();
    expect(count(made[0]?.calls, 'destroy')).toBe(1);
    frame();
    expect(made.length).toBe(2);
  });

  it('restarting after dispose builds fresh Graphics', () => {
    const { scene, made, frame } = fakeScene();
    const ctl = createBurst(scene, () => 10, 7);
    ctl.start(spec());
    frame();
    ctl.dispose();
    ctl.start(spec());
    frame();
    expect(made.length).toBe(4);
  });
});
