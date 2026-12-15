import { describe, expect, it } from 'vitest';
import { ratesOf } from '../../tools/sim/hard-spread-pure';

describe('ratesOf', () => {
  it('returns an empty map for an empty ranking', () => {
    expect(ratesOf({ ranking: [] }).size).toBe(0);
  });

  it('keys by race and converts a 0..1 fraction to percent rounded to one decimal', () => {
    const m = ratesOf({
      ranking: [
        { race: 'echo', winRate: 0.9 },
        { race: 'fiara', winRate: 0.5004 },
        { race: 'quarrak', winRate: 0.1236 },
        { race: 'zero', winRate: 0 },
        { race: 'one', winRate: 1 },
      ],
    });
    expect(Object.fromEntries(m)).toEqual({ echo: 90, fiara: 50, quarrak: 12.4, zero: 0, one: 100 });
  });

  it('rounds half up at the second decimal and keeps ranking order', () => {
    const m = ratesOf({
      ranking: [
        { race: 'b', winRate: 0.3335 },
        { race: 'a', winRate: 0.3334 },
      ],
    });
    expect([...m.entries()]).toEqual([
      ['b', 33.4],
      ['a', 33.3],
    ]);
  });

  it('lets a later duplicate race overwrite an earlier one', () => {
    const m = ratesOf({ ranking: [{ race: 'x', winRate: 0.2 }, { race: 'x', winRate: 0.7 }] });
    expect(m.get('x')).toBe(70);
    expect(m.size).toBe(1);
  });
});
