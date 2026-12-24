import { describe, expect, it } from 'vitest';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, pickResolution } from './viewport';

// Moved from tests/e2e/responsive-wide.spec.ts: the backing-store size and crispness rules for the six non-smoke viewports.
// The real CSS fit (rect inside the window, centred, no scrollbars) stays a page-level check.
const WIDE: readonly { name: string; w: number; h: number; dsf: number; res: number }[] = [
  { name: '1024x768 4:3', w: 1024, h: 768, dsf: 1, res: 1.5 },
  { name: '1366x768', w: 1366, h: 768, dsf: 1, res: 1.5 },
  { name: '1920x1080', w: 1920, h: 1080, dsf: 1, res: 1.5 },
  { name: '2560x1440', w: 2560, h: 1440, dsf: 1, res: 2 },
  { name: '2560x1440 dsf2', w: 2560, h: 1440, dsf: 2, res: 2 },
  { name: '3440x1440 ultrawide', w: 3440, h: 1440, dsf: 1, res: 2 },
];

/** CSS size of a 16:9 canvas fitted (contain) in the window. */
function fitted(w: number, h: number): { w: number; h: number } {
  const cw = Math.min(w, (h * LOGICAL_WIDTH) / LOGICAL_HEIGHT);
  return { w: cw, h: (cw * LOGICAL_HEIGHT) / LOGICAL_WIDTH };
}

describe('wide viewports: backing store', () => {
  for (const vp of WIDE) {
    it(`${vp.name}: picks resolution ${String(vp.res)}, a whole-pixel 16:9 backing store, not upscaled more than 2x`, () => {
      const res = pickResolution(vp.dsf, vp.w, vp.h);
      expect(res).toBe(vp.res);
      const bw = LOGICAL_WIDTH * res;
      const bh = LOGICAL_HEIGHT * res;
      expect(Number.isInteger(bw) && Number.isInteger(bh)).toBe(true);
      expect(Math.abs(bw / bh - 16 / 9)).toBeLessThan(0.02);
      const css = fitted(vp.w, vp.h);
      expect(css.w).toBeLessThanOrEqual(vp.w);
      expect(css.h).toBeLessThanOrEqual(vp.h);
      // Device pixels covered by the canvas never exceed the backing store by more than the capped ratio (e2e: >= 0.5).
      expect(bw / (css.w * vp.dsf)).toBeGreaterThanOrEqual(0.5);
    });
  }
});
