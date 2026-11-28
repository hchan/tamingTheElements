import { describe, expect, it } from 'vitest';
import { DUST_H, DUST_W, SKY_LOOK, dustMote, paintSkyDust } from './sky-dust';

interface Calls { clear: number; arcs: [number, number, number][]; styles: string[] }
function fakeCtx(): { ctx: CanvasRenderingContext2D; calls: Calls } {
  const calls: Calls = { clear: 0, arcs: [], styles: [] };
  const ctx = {
    set fillStyle(v: string) { calls.styles.push(v); },
    clearRect: (): void => { calls.clear++; },
    beginPath: (): void => undefined,
    fill: (): void => undefined,
    arc: (x: number, y: number, r: number): void => { calls.arcs.push([x, y, r]); },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

describe('sky-dust', () => {
  it('dustMote keeps x, y, r and a inside their ranges', () => {
    let seed = 7;
    const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 200; i++) {
      const m = dustMote(rnd);
      expect(m.x).toBeGreaterThanOrEqual(0);
      expect(m.x).toBeLessThan(DUST_W);
      expect(m.y).toBeGreaterThan(0);
      expect(m.y).toBeLessThanOrEqual(DUST_H);
      expect(m.r).toBeGreaterThanOrEqual(0.7);
      expect(m.a).toBeGreaterThanOrEqual(0.25);
      expect(m.a).toBeLessThan(0.86);
    }
  });
  it('dustMote with a zero stream sits at the bottom clear line', () => {
    expect(dustMote(() => 0)).toEqual({ x: 0, y: DUST_H * 0.94, r: 0.7, a: 0.25 });
  });
  it('has a look for the four stages', () => {
    expect(Object.keys(SKY_LOOK).sort()).toEqual(['air', 'earth', 'fire', 'water']);
  });
  it('an unknown element only clears the canvas', () => {
    const { ctx, calls } = fakeCtx();
    paintSkyDust(ctx, 'void');
    expect(calls.clear).toBe(1);
    expect(calls.arcs).toEqual([]);
  });
  it('paints the same field on every run, in the element mote colour', () => {
    const a = fakeCtx();
    const b = fakeCtx();
    paintSkyDust(a.ctx, 'fire');
    paintSkyDust(b.ctx, 'fire');
    expect(a.calls.arcs.length).toBeGreaterThanOrEqual(340);
    expect(a.calls.arcs).toEqual(b.calls.arcs);
    expect(a.calls.styles[0]).toMatch(/^rgba\(255,163,71,/);
  });
});
