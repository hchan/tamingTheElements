import { describe, expect, it } from 'vitest';
import { LOGICAL_WIDTH } from '../boot/viewport';
import { NAME_SAFE_W, PORTRAIT_X, fitTitlePx, nameHalfWidth, portraitCx, portraitSide } from './super-layout';

describe('fitTitlePx', () => {
  it('keeps base when it fits or width is degenerate', () => {
    expect(fitTitlePx(100, 300, 300)).toBe(100);
    expect(fitTitlePx(100, 0, 300)).toBe(100);
  });
  it('shrinks proportionally, floored at 40% of base', () => {
    expect(fitTitlePx(100, 400, 200)).toBe(50);
    expect(fitTitlePx(100, 1000, 200)).toBe(40);
  });
});

describe('portraitCx', () => {
  it('mirrors around the screen at k <= 1', () => {
    expect(portraitCx(-1, 1)).toBe(PORTRAIT_X);
    expect(portraitCx(1, 1)).toBe(LOGICAL_WIDTH - PORTRAIT_X);
  });
});

describe('portraitSide', () => {
  it('keeps the caster side when clear, swaps when blocked, 0 when both blocked', () => {
    const left = { x0: 0, y0: 0, x1: 300, y1: 1000 };
    const right = { x0: LOGICAL_WIDTH - 300, y0: 0, x1: LOGICAL_WIDTH, y1: 1000 };
    expect(portraitSide(-1, 300, 1, [])).toBe(-1);
    expect(portraitSide(-1, 300, 1, [left])).toBe(1);
    expect(portraitSide(1, 300, 1, [right])).toBe(-1);
    expect(portraitSide(-1, 300, 1, [left, right])).toBe(0);
  });
});

describe('nameHalfWidth', () => {
  it('is half the safe width with nothing to avoid', () => {
    expect(nameHalfWidth(300, 50, [])).toBe(NAME_SAFE_W / 2);
  });
  it('ignores rects outside the band rows and narrows for ones inside', () => {
    const far = { x0: 900, y0: 0, x1: 1000, y1: 100 };
    expect(nameHalfWidth(500, 50, [far])).toBe(NAME_SAFE_W / 2);
    const near = { x0: LOGICAL_WIDTH / 2 + 100, y0: 450, x1: LOGICAL_WIDTH, y1: 550 };
    expect(nameHalfWidth(500, 50, [near])).toBe(88);
  });
});
