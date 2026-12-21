import { describe, expect, it } from 'vitest';
import { clearAbove, overlapsAny, slideClear } from './defence-callouts';
import { benchRects, popCeil } from './pop-lanes';
import { NUMBER_MAX_SLIDE, NUMBER_POP_GAP } from '../hud/damage-number-math';

// Pure form of the CALLOUT-POP-1 claims that callout-pop-lanes.spec.ts S5b used to check in a browser: a call-out pinned under the
// popCeil ceiling (scrim plus the 2v2 bench row) keeps >= 7 px from the damage pop over the same fighter, and slides sideways to do it.
const GAP = 7;
const BENCH = benchRects([1, 1]);
const HALF_W = 50;
const H = 24;
const FRAME = { x: 0, w: 1280 };

/** Space between two rects along the axis where they are furthest apart (negative: they overlap on both axes). */
const gapBetween = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): number =>
  Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), b.y - (a.y + a.h), a.y - (b.y + b.h));

/** The placement `placeOne` runs at the ceiling: lift, pin under the ceiling, slide sideways when still overlapping, pin again. */
function place(cx: number, natural: number, pops: { x: number; y: number; w: number; h: number }[]): { cx: number; top: number } {
  const ceilAt = (x: number): number => popCeil(BENCH, x - HALF_W, x + HALF_W);
  let x = cx;
  let bottom = Math.max(clearAbove(x, natural, HALF_W, H, pops, NUMBER_POP_GAP), ceilAt(x) + H);
  if (overlapsAny(x, bottom, HALF_W, H, pops, NUMBER_POP_GAP)) {
    x = slideClear(x, bottom, HALF_W, H, pops, NUMBER_POP_GAP, FRAME.x + 16, FRAME.x + FRAME.w - 16, NUMBER_MAX_SLIDE, FRAME.w / 2, cx);
    bottom = Math.max(clearAbove(x, natural, HALF_W, H, pops, NUMBER_POP_GAP), ceilAt(x) + H);
  }
  return { cx: x, top: bottom - H };
}

describe('call-out pinned under the pop ceiling (CALLOUT-POP-1, S5b)', () => {
  const bench = BENCH[0]?.[0] ?? { x: 0, y: 0, w: 0, h: 0 };
  const cx = bench.x + bench.w / 2;

  it('the ceiling over the bench row sits at least 4 px under the bench rect', () => {
    expect(bench.w).toBeGreaterThan(0);
    expect(popCeil(BENCH, cx - HALF_W, cx + HALF_W)).toBeGreaterThanOrEqual(bench.y + bench.h + 4);
  });

  it('stays at or under the ceiling, keeps >= 7 px from the pop and slides sideways, at every pop age', () => {
    const ceil = popCeil(BENCH, cx - HALF_W, cx + HALF_W);
    let slid = 0;
    // The pop rides up from below the call-out through its lane; the call-out starts above it, pinned at the ceiling.
    for (let rise = 0; rise <= 120; rise += 6) {
      const pop = { x: cx - 30, y: ceil + 40 - rise, w: 60, h: 20 };
      const out = place(cx, ceil + H + 6, [pop]);
      expect(out.top).toBeGreaterThanOrEqual(bench.y + bench.h + 4);
      const box = { x: out.cx - HALF_W, y: out.top, w: HALF_W * 2, h: H };
      expect(gapBetween(box, pop), `rise ${String(rise)}`).toBeGreaterThanOrEqual(GAP);
      expect(out.cx - HALF_W).toBeGreaterThanOrEqual(FRAME.x + 16);
      expect(out.cx + HALF_W).toBeLessThanOrEqual(FRAME.x + FRAME.w - 16);
      if (Math.abs(out.cx - cx) > 4) slid++;
    }
    expect(slid, 'the call-out never slid sideways').toBeGreaterThan(0);
  });
});
