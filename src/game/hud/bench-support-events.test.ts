import { describe, expect, it } from 'vitest';
import { benchMarkers } from './bench-support-markers';
import { toBenchSupportEvents, type RawBenchSupport } from './bench-support-events';

const raw = (effect: string, value: number, tick = 10, benchSlot = 1): RawBenchSupport => ({ tick, team: 0, benchSlot, effect, value });

describe('toBenchSupportEvents', () => {
  it('maps effects, renames fields and sorts by tick', () => {
    expect(toBenchSupportEvents([raw('boost', 15, 20), raw('heal', 29.6, 10)])).toEqual([
      { tick: 10, team: 0, slot: 1, kind: 'heal', amount: 30 },
      { tick: 20, team: 0, slot: 1, kind: 'boost', amount: 15 },
    ]);
  });
  it('drops unknown effects, bad slots and empty amounts', () => {
    expect(toBenchSupportEvents([raw('poison', 5), raw('toString', 5), raw('heal', 5, 1, -1), raw('heal', 5, 1, 0.5), raw('heal', 0), raw('heal', NaN), raw('heal', 0.2)])).toEqual([]);
  });
  it('feeds benchMarkers', () => {
    const m = benchMarkers(toBenchSupportEvents([raw('cleanse', 2)]), 0, 1, 12, true);
    expect(m.map((x) => x.shape)).toEqual(['drop']);
  });
});
