import { describe, expect, it } from 'vitest';
import { type RangedMedian, judgeRangedSpacing, loadRangedSpacingConfig, slot1RangedHeroes } from '../../tools/ci/ranged-spacing-gates';

const config = { minRangedHits: 100, minMedianRangedHitPx: { x: 80 } };
const row = (over: Partial<RangedMedian>): RangedMedian => ({ race: 'x', hits: 500, medianPx: 120, ...over });

describe('nightly ranged-spacing gate (tools/ci/ranged-spacing-gates.ts)', () => {
  it('passes a median at or above its band', () => {
    expect(judgeRangedSpacing([row({ medianPx: 80 })], config)).toEqual([]);
  });

  it('fails a median under the band', () => {
    expect(judgeRangedSpacing([row({ medianPx: 79 })], config).some((f) => f.includes('median ranged hit distance 79'))).toBe(true);
  });

  it('fails too few hits and a missing band', () => {
    expect(judgeRangedSpacing([row({ hits: 5 })], config).some((f) => f.includes('only 5 ranged hits'))).toBe(true);
    expect(judgeRangedSpacing([row({ race: 'y' })], config).some((f) => f.includes('no minMedianRangedHitPx'))).toBe(true);
  });

  it('the committed bands cover exactly the slot-1 ranged heroes', () => {
    const c = loadRangedSpacingConfig();
    expect(Object.keys(c.minMedianRangedHitPx).sort()).toEqual(slot1RangedHeroes().sort());
    for (const v of Object.values(c.minMedianRangedHitPx)) expect(v).toBeGreaterThan(0);
    expect(c.minRangedHits).toBeGreaterThan(0);
  });
});
