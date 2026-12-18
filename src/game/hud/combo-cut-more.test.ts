import { describe, expect, it } from 'vitest';
import { chipHiddenByCut } from './combo-cut';
import { CUT_BAND_KEY } from './cut-numbers';

describe('chipHiddenByCut (mutation audit)', () => {
  it('tests the full chip box, so a tall chip starting inside the band is hidden', () => {
    const r = { get: (k: string) => (k === CUT_BAND_KEY ? { top: 200, bottom: 280 } : undefined) };
    expect(chipHiddenByCut(r, 250, 100)).toBe(true); // 250..350 starts inside the band
    expect(chipHiddenByCut(r, 280, 100)).toBe(false); // starts at the bottom edge
  });
});
