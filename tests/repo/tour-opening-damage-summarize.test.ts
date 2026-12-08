import { describe, expect, it } from 'vitest';
import { summarize } from '../../tools/sim/tour-opening-damage-summarize';

describe('summarize', () => {
  it('reports min, max and mean rounded to one decimal', () => {
    const rows = [
      { seed: 1, damage: 3 },
      { seed: 2, damage: 4 },
      { seed: 3, damage: 4 },
    ];
    expect(summarize(rows)).toEqual({ min: 3, max: 4, mean: 3.7 });
  });
  it('handles a single row', () => {
    expect(summarize([{ seed: 9, damage: 5 }])).toEqual({ min: 5, max: 5, mean: 5 });
  });
  it('throws on an empty array', () => {
    expect(() => summarize([])).toThrow('summarize: no rows');
  });
});
