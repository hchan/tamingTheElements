import { describe, expect, it } from 'vitest';
import { DUST_H, DUST_W, SKY_LOOK, dustMote, paintSkyDust } from './sky-dust';

function seq(values: readonly number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length] ?? 0;
}

/** A recording stand-in for CanvasRenderingContext2D: logs fills and the arcs they paint. */
function fakeCtx() {
  const arcs: { x: number; y: number; r: number; fill: string }[] = [];
  let fillStyle = '';
  let cleared = 0;
  let pending: { x: number; y: number; r: number } | undefined;
  const ctx = {
    get fillStyle() { return fillStyle; },
    set fillStyle(v: string) { fillStyle = v; },
    clearRect: () => { cleared++; },
    beginPath: () => { pending = undefined; },
    arc: (x: number, y: number, r: number) => { pending = { x, y, r }; },
    fill: () => { if (pending) arcs.push({ ...pending, fill: fillStyle }); },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, arcs, cleared: () => cleared };
}

describe('sky dust', () => {
  it('places motes inside the field, clear of the bottom edge, with a visible alpha and radius', () => {
    const rnd = seq([0.1, 0.9, 0.5, 0.3, 0.7, 0.2, 0.99, 0.01, 0.6, 0.45, 0.8, 0.05]);
    for (let i = 0; i < 40; i++) {
      const m = dustMote(rnd);
      expect(m.x).toBeGreaterThanOrEqual(0);
      expect(m.x).toBeLessThan(DUST_W);
      expect(m.y).toBeGreaterThanOrEqual(0);
      expect(m.y).toBeLessThanOrEqual(DUST_H * 0.94);
      expect(m.r).toBeGreaterThanOrEqual(0.7);
      expect(m.a).toBeGreaterThanOrEqual(0.25);
      expect(m.a).toBeLessThan(0.85);
    }
  });

  it('is denser toward the bottom: the y draw is biased to large values', () => {
    expect(dustMote(seq([0, 1, 0, 0])).y).toBeCloseTo(0);
    expect(dustMote(seq([0, 0, 0, 0])).y).toBeCloseTo(DUST_H * 0.94);
  });

  it('paints the same field for the same element and a different one per element', () => {
    const a = fakeCtx();
    const b = fakeCtx();
    const c = fakeCtx();
    paintSkyDust(a.ctx, 'fire');
    paintSkyDust(b.ctx, 'fire');
    paintSkyDust(c.ctx, 'water');
    expect(a.arcs.length).toBeGreaterThanOrEqual(2 * 170);
    expect(b.arcs).toEqual(a.arcs);
    expect(c.arcs).not.toEqual(a.arcs);
  });

  it('colours the motes with the stage mote colour and a faint halo three times the core radius', () => {
    const { ctx, arcs } = fakeCtx();
    paintSkyDust(ctx, 'air');
    const mote = SKY_LOOK['air']?.mote ?? 0;
    const rgb = [(mote >> 16) & 255, (mote >> 8) & 255, mote & 255].join(',');
    expect(arcs.every((p) => p.fill.startsWith(`rgba(${rgb},`))).toBe(true);
    expect(arcs[0]?.r).toBeCloseTo((arcs[1]?.r ?? 0) * 3);
  });

  it('clears the canvas and paints nothing for an unknown element', () => {
    const { ctx, arcs, cleared } = fakeCtx();
    paintSkyDust(ctx, 'void');
    expect(cleared()).toBe(1);
    expect(arcs).toHaveLength(0);
  });
});
