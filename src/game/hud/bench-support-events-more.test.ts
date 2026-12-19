import { describe, expect, it } from 'vitest';
import { toBenchSupportEvents, type RawBenchSupport } from './bench-support-events';

const raw = (effect: string, value: number, tick = 10, benchSlot = 1, team = 0): RawBenchSupport => ({ tick, team, benchSlot, effect, value });

describe('toBenchSupportEvents (more)', () => {
  it('maps each effect to its own kind and carries team and slot', () => {
    const out = toBenchSupportEvents([raw('heal', 5, 1, 2, 1), raw('boost', 6, 2, 0, 0), raw('cleanse', 7, 3, 1, 1)]);
    expect(out).toEqual([
      { tick: 1, team: 1, slot: 2, kind: 'heal', amount: 5 },
      { tick: 2, team: 0, slot: 0, kind: 'boost', amount: 6 },
      { tick: 3, team: 1, slot: 1, kind: 'cleanse', amount: 7 },
    ]);
  });
  it('keeps slot 0 and drops negative slots', () => {
    expect(toBenchSupportEvents([raw('heal', 3, 1, 0)])).toHaveLength(1);
    expect(toBenchSupportEvents([raw('heal', 3, 1, -1)])).toEqual([]);
  });
  it('rounds the amount, keeps 1 and drops anything that rounds to 0 or below', () => {
    const amt = (v: number) => toBenchSupportEvents([raw('heal', v)])[0]?.amount;
    expect(amt(1)).toBe(1);
    expect(amt(0.5)).toBe(1);
    expect(amt(1.4)).toBe(1);
    expect(amt(1.5)).toBe(2);
    expect(amt(0.49)).toBeUndefined();
    expect(amt(-2)).toBeUndefined();
  });
  it('drops infinite amounts', () => {
    expect(toBenchSupportEvents([raw('heal', Infinity), raw('heal', -Infinity)])).toEqual([]);
  });
  it('matches effect names exactly (case sensitive, no inherited keys)', () => {
    expect(toBenchSupportEvents([raw('Heal', 5), raw('', 5), raw('constructor', 5), raw('hasOwnProperty', 5)])).toEqual([]);
  });
  it('sorts by tick ascending and keeps input order for equal ticks', () => {
    const out = toBenchSupportEvents([raw('heal', 1, 30), raw('boost', 2, 10), raw('cleanse', 3, 20), raw('heal', 4, 10)]);
    expect(out.map((e) => [e.tick, e.amount])).toEqual([[10, 2], [10, 4], [20, 3], [30, 1]]);
  });
  it('does not mutate the input array', () => {
    const input = [raw('heal', 1, 30), raw('heal', 2, 10)];
    toBenchSupportEvents(input);
    expect(input.map((r) => r.tick)).toEqual([30, 10]);
  });
});
