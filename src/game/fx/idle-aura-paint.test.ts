import { describe, expect, it } from 'vitest';
import { IDLE_FRAMES } from './idle-aura';
import { paintCell, type Ctx2D } from './idle-aura-paint';

interface Rec { fills: number; strokes: number; gradStops: string[] }

/** Recording fake 2D context: counts fill/fillRect calls and records gradient stops. */
function fake(): { g: Ctx2D; rec: Rec } {
  const rec: Rec = { fills: 0, strokes: 0, gradStops: [] };
  const target: Record<string, unknown> = {
    fill: () => { rec.fills++; },
    stroke: () => { rec.strokes++; },
    fillRect: () => { rec.fills++; },
    createRadialGradient: () => ({ addColorStop: (_o: number, c: string) => { rec.gradStops.push(c); } }),
  };
  const g = new Proxy(target, {
    get: (t, k: string) => (k in t ? t[k] : () => undefined),
    set: (t, k: string, v: unknown) => { t[k] = v; return true; },
  }) as unknown as Ctx2D;
  return { g, rec };
}

describe('idle-aura paintCell', () => {
  it.each([...IDLE_FRAMES, 'halo'])('cell %s draws at least one fill or stroke', (name) => {
    const { g, rec } = fake();
    paintCell(g, name, 16, 16);
    expect(rec.fills + rec.strokes).toBeGreaterThan(0);
  });

  it('an unknown name draws only the default soft blob (one fill, alpha 0.8)', () => {
    const { g, rec } = fake();
    paintCell(g, 'no-such-cell', 16, 16);
    expect(rec.fills).toBe(1);
    expect(rec.gradStops[0]).toBe('rgba(255,255,255,0.8)');
  });

  it('blob applies its alpha (halo peak 1 with a 0.6 mid stop; haze 0.55)', () => {
    const halo = fake();
    paintCell(halo.g, 'halo', 16, 16);
    expect(halo.rec.gradStops).toEqual(['rgba(255,255,255,1)', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0)']);
    const haze = fake();
    paintCell(haze.g, 'haze', 16, 16);
    expect(haze.rec.gradStops[0]).toBe('rgba(255,255,255,0.55)');
  });
});
