import { describe, expect, it } from 'vitest';
import { AMBIENT_EFFECTS, weatherEffectRow } from './ambient-effects';

const NONE = { burnTrimEvery: 0, projectileDriftEvery: 0 };

describe('ambient effects mutation kills (1218bu)', () => {
  it('pins the whole table by index', () => {
    expect(AMBIENT_EFFECTS).toHaveLength(10);
    const expected = [
      NONE,
      NONE,
      NONE,
      { burnTrimEvery: 25, projectileDriftEvery: 0 },
      NONE,
      NONE,
      NONE,
      NONE,
      { burnTrimEvery: 0, projectileDriftEvery: 5 },
      NONE,
    ];
    expect(AMBIENT_EFFECTS).toEqual(expected);
  });
  it('ambient lookup by kind', () => {
    expect(weatherEffectRow(3)).toEqual({ burnTrimEvery: 25, projectileDriftEvery: 0 });
    expect(weatherEffectRow(8)).toEqual({ burnTrimEvery: 0, projectileDriftEvery: 5 });
    expect(weatherEffectRow(4)).toEqual(NONE);
    expect(weatherEffectRow(9)).toEqual(NONE);
    expect(weatherEffectRow(0)).toEqual(NONE);
  });
  it('a positive cast kind wins over the ambient row, castKind 0 does not', () => {
    expect(weatherEffectRow(3, 8)).toEqual({ burnTrimEvery: 0, projectileDriftEvery: 5 });
    expect(weatherEffectRow(8, 3)).toEqual({ burnTrimEvery: 25, projectileDriftEvery: 0 });
    expect(weatherEffectRow(3, 0)).toEqual({ burnTrimEvery: 25, projectileDriftEvery: 0 });
    expect(weatherEffectRow(0, 3)).toEqual({ burnTrimEvery: 25, projectileDriftEvery: 0 });
    expect(weatherEffectRow(3, 1)).toEqual(NONE);
  });
  it('unknown kinds and negatives have no effect', () => {
    expect(weatherEffectRow(10)).toEqual(NONE);
    expect(weatherEffectRow(99)).toEqual(NONE);
    expect(weatherEffectRow(-1)).toEqual(NONE);
    expect(weatherEffectRow(3, 99)).toEqual(NONE);
  });
  it('default cast argument is 0 (omitted equals explicit 0)', () => {
    for (let k = 0; k < 10; k++) expect(weatherEffectRow(k)).toBe(weatherEffectRow(k, 0));
  });
});
