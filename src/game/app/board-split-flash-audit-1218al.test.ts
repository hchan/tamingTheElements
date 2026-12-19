import { describe, expect, it } from 'vitest';
import { boardSplitFlash, SPLIT_FLASH_MS } from './board-split-flash';

describe('boardSplitFlash audit 1218al', () => {
  it('frame values and bounds', () => {
    expect(SPLIT_FLASH_MS).toBe(400);
    expect(boardSplitFlash(-1, 100, 50, 'fire', false)).toBeUndefined();
    expect(boardSplitFlash(400, 100, 50, 'fire', false)).toBeUndefined();
    const f = boardSplitFlash(0, 101, 50, 'fire', false);
    expect(f?.alpha).toBeCloseTo(0.8, 10);
    expect(f?.rects[0]).toEqual({ x: 0, y: 0, w: 48, h: 50, color: 0xd8501f });
    expect(f?.rects[1]).toEqual({ x: 53, y: 0, w: 48, h: 50, color: 0x101820 });
    expect(boardSplitFlash(200, 100, 50, 'void', false)?.alpha).toBeCloseTo(0.4, 10);
    expect(boardSplitFlash(399, 100, 50, 'void', false)?.alpha).toBeGreaterThan(0);
  });
  it('reduced motion is static', () => {
    expect(boardSplitFlash(0, 100, 50, 'air', true)?.alpha).toBe(0.5);
    expect(boardSplitFlash(300, 100, 50, 'air', true)?.alpha).toBe(0.5);
    expect(boardSplitFlash(0, 100, 50, 'air', true)?.rects[0].color).toBe(0xb9d7e6);
  });
});
