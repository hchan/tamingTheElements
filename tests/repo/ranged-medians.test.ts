import { describe, expect, it } from 'vitest';
import { rangedMedians } from '../../tools/ci/ranged-spacing-gates';
import type { RaceRange } from '../../tools/sim/range-probe';

const range = (rangedDists: number[]): RaceRange => ({ rangedDists }) as unknown as RaceRange;

describe('rangedMedians (tools/ci/ranged-spacing-gates.ts)', () => {
  it('gives the hit count and median of an unsorted distance list', () => {
    const res = new Map([['a', range([30, 10, 20])]]);
    expect(rangedMedians(res, ['a'])).toEqual([{ race: 'a', hits: 3, medianPx: 20 }]);
  });

  it('keeps the order of the heroes passed in, not the map order', () => {
    const res = new Map([['a', range([10])], ['b', range([40])]]);
    expect(rangedMedians(res, ['b', 'a']).map((r) => r.race)).toEqual(['b', 'a']);
  });

  it('gives zero hits and zero median for a hero missing from the map', () => {
    const res = new Map([['a', range([10])]]);
    expect(rangedMedians(res, ['a', 'b'])[1]).toEqual({ race: 'b', hits: 0, medianPx: 0 });
  });
});
