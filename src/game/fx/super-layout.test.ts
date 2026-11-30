import { describe, expect, it } from 'vitest';
import { LOGICAL_WIDTH } from '../boot/viewport';
import { bandExt } from './super-band';
import { NAME_SAFE_W, PORTRAIT_X, bigTitleBox, fitTitlePx, nameHalfWidth, portraitCx, portraitRect, portraitSide } from './super-layout';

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

describe('bigTitleBox', () => {
  it('spans the screen minus a 40 px edge on both sides when the portrait is off', () => {
    for (const side of [-1, 1]) {
      expect(bigTitleBox(side, 1, false)).toEqual({ cx: LOGICAL_WIDTH / 2, w: LOGICAL_WIDTH - 80 });
    }
  });
  it('left portrait: the title runs from the portrait inner edge to the far right edge', () => {
    const r = Math.min(133, bandExt(1) + 8);
    const inner = PORTRAIT_X + r + 12;
    const outer = LOGICAL_WIDTH - 40;
    expect(bigTitleBox(-1, 1, true)).toEqual({ cx: (inner + outer) / 2, w: outer - inner });
  });
  it('right portrait: the title runs from the left edge to the portrait inner edge', () => {
    const r = Math.min(133, bandExt(1) + 8);
    const outer = LOGICAL_WIDTH - PORTRAIT_X - r - 12;
    expect(bigTitleBox(1, 1, true)).toEqual({ cx: (40 + outer) / 2, w: outer - 40 });
  });
  it('the two sides mirror each other in width and stay inside the screen', () => {
    for (const k of [1, 1.5, 2]) {
      const l = bigTitleBox(-1, k, true);
      const r = bigTitleBox(1, k, true);
      expect(l.w).toBeCloseTo(r.w, 9);
      expect(l.cx + r.cx).toBeCloseTo(LOGICAL_WIDTH, 9);
      expect(l.w).toBeGreaterThan(0);
      expect(l.cx - l.w / 2).toBeGreaterThanOrEqual(0);
      expect(l.cx + l.w / 2).toBeLessThanOrEqual(LOGICAL_WIDTH);
    }
  });
});

describe('portraitRect', () => {
  it('is a square centred on the portrait column and the band row', () => {
    const r = Math.min(133, bandExt(1) + 8);
    expect(portraitRect(-1, 300, 1)).toEqual({ x0: PORTRAIT_X - r, y0: 300 - r, x1: PORTRAIT_X + r, y1: 300 + r });
    expect(portraitRect(1, 300, 1)).toEqual({
      x0: LOGICAL_WIDTH - PORTRAIT_X - r,
      y0: 300 - r,
      x1: LOGICAL_WIDTH - PORTRAIT_X + r,
      y1: 300 + r,
    });
  });
  it('stays square and follows portraitCx at a big k', () => {
    const k = 2;
    const rect = portraitRect(-1, 500, k);
    expect(rect.x1 - rect.x0).toBe(rect.y1 - rect.y0);
    expect((rect.x0 + rect.x1) / 2).toBeCloseTo(portraitCx(-1, k), 9);
    expect((rect.y0 + rect.y1) / 2).toBe(500);
  });
});
