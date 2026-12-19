import { describe, expect, it } from 'vitest';
import { boardSplitFlash, SPLIT_FLASH_MS } from './board-split-flash';
import { BAND_COLORS } from './board-draw';

describe('boardSplitFlash', () => {
  it('fades from the peak and is over at the end', () => {
    const start = boardSplitFlash(0, 800, 600, 'fire', false);
    const mid = boardSplitFlash(SPLIT_FLASH_MS / 2, 800, 600, 'fire', false);
    const last = boardSplitFlash(SPLIT_FLASH_MS - 1, 800, 600, 'fire', false);
    expect(start?.alpha).toBeCloseTo(0.8, 10);
    expect(mid?.alpha).toBeCloseTo(0.4, 10);
    expect(start?.alpha).toBeGreaterThan(mid?.alpha ?? 1);
    expect(mid?.alpha).toBeGreaterThan(last?.alpha ?? 1);
    expect(last?.alpha).toBeCloseTo(0.002, 10);
    expect(boardSplitFlash(SPLIT_FLASH_MS, 800, 600, 'fire', false)).toBeUndefined();
    expect(boardSplitFlash(-1, 800, 600, 'fire', false)).toBeUndefined();
  });

  it('two halves cover the board width apart from a thin gap', () => {
    const f = boardSplitFlash(0, 801, 600, 'water', false);
    expect(f?.rects).toEqual([
      { x: 0, y: 0, w: 398, h: 600, color: BAND_COLORS.water },
      { x: 403, y: 0, w: 398, h: 600, color: 0x101820 },
    ]);
    const [a, d] = f?.rects ?? [];
    expect(a?.x).toBe(0);
    expect((d?.x ?? 0) + (d?.w ?? 0)).toBe(801);
    expect(a?.h).toBe(600);
    expect(a?.color).toBe(BAND_COLORS.water);
    expect((d?.x ?? 0) - ((a?.x ?? 0) + (a?.w ?? 0))).toBeLessThanOrEqual(5);
  });

  it('reduced motion gives one static frame for the whole duration', () => {
    const a = boardSplitFlash(0, 800, 600, 'air', true);
    const b = boardSplitFlash(SPLIT_FLASH_MS - 1, 800, 600, 'air', true);
    expect(a).toEqual(b);
    expect(a?.alpha).toBe(0.5);
    expect(boardSplitFlash(SPLIT_FLASH_MS, 800, 600, 'air', true)).toBeUndefined();
  });
});
