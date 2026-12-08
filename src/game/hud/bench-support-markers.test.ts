import { describe, expect, it } from 'vitest';
import { MARKER_TICKS, SUPPORT_SHAPES, benchMarkers, type BenchSupportEvent } from './bench-support-markers';

const ev = (kind: BenchSupportEvent['kind'], amount: number, tick = 100, team = 0, slot = 1): BenchSupportEvent => ({ tick, team, slot, kind, amount });

describe('benchMarkers', () => {
  it('shape-codes each kind and carries a number', () => {
    const m = benchMarkers([ev('cleanse', 2), ev('heal', 30), ev('boost', 15)], 0, 1, 105, false);
    expect(m.map((x) => x.shape)).toEqual(['heart', 'arrow', 'drop']);
    expect(m.map((x) => x.label)).toEqual(['30', '+15%', '2']);
    expect(new Set(Object.values(SUPPORT_SHAPES)).size).toBe(3);
  });
  it('filters by team and slot and by the live window', () => {
    const events = [ev('heal', 10)];
    expect(benchMarkers(events, 1, 1, 100, false)).toEqual([]);
    expect(benchMarkers(events, 0, 2, 100, false)).toEqual([]);
    expect(benchMarkers(events, 0, 1, 99, false)).toEqual([]);
    expect(benchMarkers(events, 0, 1, 100 + MARKER_TICKS, false)).toEqual([]);
    expect(benchMarkers(events, 0, 1, 100 + MARKER_TICKS - 1, false)).toHaveLength(1);
  });
  it('sums repeat events of one kind', () => {
    expect(benchMarkers([ev('heal', 10, 100), ev('heal', 5, 110)], 0, 1, 112, false)[0]?.label).toBe('15');
  });
  it('reduced motion is static: full alpha and scale across the window', () => {
    for (const t of [100, 101, 130, 100 + MARKER_TICKS - 1]) {
      const m = benchMarkers([ev('heal', 10)], 0, 1, t, true)[0];
      expect([m?.alpha, m?.scale]).toEqual([1, 1]);
    }
    const a = benchMarkers([ev('heal', 10)], 0, 1, 100, false)[0];
    expect(a?.alpha).toBeLessThan(1);
    expect(a?.scale).toBeLessThan(1);
  });
  it('has a text alternative', () => {
    expect(benchMarkers([ev('boost', 20)], 0, 1, 100, true)[0]?.ariaLabel).toBe('Bench 2 boosted 20 percent');
  });
});
