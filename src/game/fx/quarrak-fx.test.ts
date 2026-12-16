import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import { HURL_ROCK_R, HURL_TICKS, HURL_TRAIL, ROLL_TICKS, boulderRoll, hurlRock, paintRock } from './quarrak-fx';

describe('quarrak-fx', () => {
  it('hurlRock returns nothing outside its lifetime', () => {
    expect(hurlRock(0, 0, 0, -1, false)).toBeUndefined();
    expect(hurlRock(0, 0, 0, HURL_TICKS + 1, false)).toBeUndefined();
    expect(hurlRock(0, 0, 0, HURL_TICKS, false)?.alpha).toBeCloseTo(0.3);
  });

  it('hurlRock travels away from the caster and mirrors for west-facing dirs', () => {
    const east = hurlRock(100, 100, 0, 9, false);
    const west = hurlRock(100, 100, 4, 9, false);
    expect(east?.rock[0]).toBeGreaterThan(100);
    expect(west?.rock[0]).toBeLessThan(100);
    expect(east?.chips).toHaveLength(7);
    expect(east?.dust).toHaveLength(HURL_TRAIL);
  });

  it('the thrown rock is big enough to read and trails dust behind it', () => {
    const f = hurlRock(100, 100, 0, 9, false);
    const xs = (f?.rock ?? []).filter((_, i) => i % 2 === 0);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(HURL_ROCK_R);
    expect(f?.dust).toHaveLength(HURL_TRAIL);
    expect((f?.dust ?? []).every((d) => d.x < (f?.rock[0] ?? 0) + HURL_ROCK_R)).toBe(true);
    expect(Math.min(...(f?.dust ?? []).map((d) => d.r))).toBeGreaterThan(8);
  });

  it('reduced motion holds the mid-life pose regardless of age', () => {
    expect(hurlRock(0, 0, 0, 2, true)).toEqual(hurlRock(0, 0, 0, 15, true));
    expect(boulderRoll(0, 0, 0, 3, true)).toEqual(boulderRoll(0, 0, 0, 30, true));
  });

  it('boulderRoll is deterministic, has no chips, and grows dust behind it', () => {
    expect(boulderRoll(0, 0, 0, ROLL_TICKS + 1, false)).toBeUndefined();
    const a = boulderRoll(50, 60, 0, 20, false);
    expect(a).toEqual(boulderRoll(50, 60, 0, 20, false));
    expect(a?.chips).toHaveLength(0);
    expect(a?.dust.length).toBeGreaterThan(0);
    expect(boulderRoll(50, 60, 0, 0, false)?.dust).toHaveLength(1);
  });

  it('paintRock draws every part onto the fake graphics', () => {
    const calls: string[] = [];
    const mk = (): Record<string, unknown> => {
      const g: Record<string, unknown> = {};
      for (const m of ['fillStyle', 'fillCircle', 'fillPoints', 'lineStyle', 'strokePoints', 'strokeCircle']) g[m] = (): unknown => { calls.push(m); return g; };
      return g;
    };
    const f = hurlRock(0, 0, 0, 5, false);
    expect(f?.rock).toHaveLength(16);
    expect(f?.chips).toHaveLength(7);
    if (!f) return;
    paintRock(mk() as never, mk() as never, f);
    expect(calls.filter((c) => c === 'fillCircle')).toHaveLength(f.chips.length + 2 * f.dust.length);
    expect(calls).toContain('strokePoints');
  });
});
