import { describe, expect, it } from 'vitest';
import { CHAOS_TICKS, chaosGather, paintChaosGather, type ChaosGather, type ChaosPen } from './chaos-orb-cue';

const at = (age: number, dir = 0, reduced = false): ChaosGather => {
  const g = chaosGather(0, 0, dir, age, reduced);
  if (!g) throw new Error('expected a cue');
  return g;
};

describe('chaos orb cast cue', () => {
  it('gathers while live and is gone after its ticks or before the cast', () => {
    expect(at(0).motes.length).toBe(8);
    expect(chaosGather(0, 0, 0, CHAOS_TICKS + 1, false)).toBeUndefined();
    expect(chaosGather(0, 0, 0, -1, false)).toBeUndefined();
  });
  it('sits on the hand in front of the caster', () => {
    expect(at(5, 0).hand.x).toBeGreaterThan(0);
    expect(at(5, 4).hand.x).toBeLessThan(0);
  });
  it('motes close in and the glow swells, flashing at the end', () => {
    const a = at(1);
    const b = at(13);
    const dist = (c: ChaosGather): number => Math.abs((c.motes[0]?.x ?? 0) - c.hand.x) + Math.abs((c.motes[0]?.y ?? 0) - c.hand.y);
    expect(dist(b)).toBeLessThan(dist(a));
    expect(b.glow).toBeGreaterThan(a.glow);
    expect(a.flash).toBe(0);
    expect(b.flash).toBeGreaterThan(0);
  });
  it('reduced motion: no motes, no flash, same still glow at any age', () => {
    const r = at(2, 1, true);
    expect(r.motes.length).toBe(0);
    expect(r.flash).toBe(0);
    expect(r).toEqual(at(11, 1, true));
  });
  it('paints glow, flash and one circle per mote', () => {
    let n = 0;
    const pen: ChaosPen = { fillStyle: () => pen, fillCircle: () => { n++; return pen; } };
    paintChaosGather(pen, at(13));
    expect(n).toBe(2 + 1 + 8);
  });
});
