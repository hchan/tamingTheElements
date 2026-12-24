import { describe, expect, it } from 'vitest';
import { Sfc32 } from '@core/index';
import { overlap } from '../hud/avoid-rects';
import { POP_CEIL_FLOOR, POP_CEIL_PAD, POP_LANE_PX, POP_NUMBER_CLEAR_PX, POP_MAX_LANES, POP_NEAR_X, POP_NEAR_Y, popCeil, popLaneLift, clearOfChips, benchRects, clearOfRectLists } from './pop-lanes';
import { chipRect, tagPill } from '../hud/slim-hud';
import { SCRIM_BOTTOM } from '../hud/slim-hud';

describe('popLaneLift', () => {
  it('does not lift the first pop', () => {
    expect(popLaneLift([], 100, 100)).toBe(0);
  });
  it('takes the next lane up for each lane a nearby live pop occupies', () => {
    expect(popLaneLift([{ x: 100, y: 100 }], 110, 95)).toBe(POP_LANE_PX);
    expect(popLaneLift([{ x: 100, y: 100 }, { x: 105, y: 100 - POP_LANE_PX }], 100, 100)).toBe(2 * POP_LANE_PX);
  });
  it('reads a pop base y plus its lift as where it is drawn', () => {
    expect(popLaneLift([{ x: 100, y: 100, lift: POP_LANE_PX }], 100, 100)).toBe(0);
  });
  it('reuses a freed lane 0 while lane 1 is still taken', () => {
    expect(popLaneLift([{ x: 100, y: 100 - POP_LANE_PX }], 100, 100)).toBe(0);
  });
  it('takes the top lane when every lane is taken', () => {
    const live = [0, 1, 2, 3].map((k) => ({ x: 100, y: 100 - k * POP_LANE_PX }));
    expect(popLaneLift(live, 100, 100)).toBe(POP_MAX_LANES * POP_LANE_PX);
  });
  it('ignores pops over the other fighter', () => {
    expect(popLaneLift([{ x: 700, y: 100 }], 100, 100)).toBe(0);
  });
  it('starts a call-out clear of the damage number on the same fighter', () => {
    // The damage number is about 34 px tall at the fighter's top; the call-out clears it.
    expect(POP_NUMBER_CLEAR_PX).toBeGreaterThanOrEqual(38 + 24 + 4);
  });
});

describe('popCeil', () => {
  const chip = (x: number, y: number, w = 100, h = 20): { x: number; y: number; w: number; h: number } => ({ x, y, w, h });
  it('is the scrim bottom with no rects', () => {
    expect(popCeil(undefined, 0, 50)).toBe(POP_CEIL_FLOOR);
    expect(popCeil([[], []], 0, 50)).toBe(POP_CEIL_FLOOR);
  });
  it('sits under an overlapping chip by the pad', () => {
    expect(popCeil([[chip(0, 81)]], 40, 90)).toBe(81 + 20 + POP_CEIL_PAD);
  });
  it('ignores a chip it does not overlap, and one it only touches', () => {
    expect(popCeil([[chip(300, 81)]], 0, 50)).toBe(POP_CEIL_FLOOR);
    expect(popCeil([[chip(100, 81)]], 0, 100)).toBe(POP_CEIL_FLOOR);
  });
  it('takes the lowest of two wrapped rows and reads both teams', () => {
    expect(popCeil([[chip(0, 81), chip(0, 105)], []], 10, 20)).toBe(105 + 20 + POP_CEIL_PAD);
    expect(popCeil([[], [chip(0, 90)]], 10, 20)).toBe(90 + 20 + POP_CEIL_PAD);
  });
  it('is pinned to the scrim bottom', () => {
    expect(POP_CEIL_FLOOR).toBe(SCRIM_BOTTOM);
  });
});

describe('clearOfChips (qa-r110: the weather badge must not hide a status chip)', () => {
  const chip = { x: 700, y: 120, w: 130, h: 24 };
  it('leaves a plate alone when there are no chips, or the chip is off to the side or well above', () => {
    expect(clearOfChips(undefined, 750, 910, 142, 52)).toBe(142);
    expect(clearOfChips([[chip], []], 900 + 20, 1000, 142, 52)).toBe(142);
    expect(clearOfChips([[{ ...chip, y: 70 }], []], 750, 910, 142, 52)).toBe(142);
  });
  it('slides the plate under a chip it overlaps, keeping the pad', () => {
    expect(clearOfChips([[], [chip]], 750, 910, 142, 52)).toBe(120 + 24 + POP_CEIL_PAD);
  });
  it('keeps sliding under a second row, and ignores a chip wholly below', () => {
    const row2 = { x: 720, y: 150, w: 120, h: 24 };
    expect(clearOfChips([[chip, row2], []], 750, 910, 142, 52)).toBe(150 + 24 + POP_CEIL_PAD);
    expect(clearOfChips([[{ x: 750, y: 400, w: 100, h: 24 }], []], 750, 910, 142, 52)).toBe(142);
  });
});

describe('benchRects', () => {
  it('is empty without a bench', () => {
    expect(benchRects([0, 0])).toEqual([[], []]);
  });
  it('covers the tag pill and each benched portrait, so popCeil sits under them', () => {
    const out = benchRects([2, 0]);
    expect(out[1]).toEqual([]);
    const r = out[0]?.[0] ?? { x: 0, y: 0, w: 0, h: 0 };
    expect(r.w).toBeGreaterThan(0);
    const pill = tagPill(0);
    const far = chipRect(0, 1);
    expect(r.x).toBeLessThanOrEqual(far.x);
    expect(r.x + r.w).toBeGreaterThanOrEqual(pill.x + pill.w);
    expect(popCeil(out, pill.x, pill.x + pill.w)).toBe(r.y + r.h + POP_CEIL_PAD);
    expect(popCeil(out, pill.x, pill.x + pill.w)).toBeGreaterThan(POP_CEIL_FLOOR);
    expect(popCeil(out, 900, 960)).toBe(POP_CEIL_FLOOR);
  });
});

describe('clearOfRectLists', () => {
  it('lifts a word above a pop rect, and above a call-out that the first lift runs into', () => {
    const pop = { x: 90, y: 80, w: 40, h: 30 };
    const callout = { x: 80, y: 40, w: 60, h: 30 };
    expect(clearOfRectLists(100, 100, 20, 20, [[pop]], 4)).toBe(76);
    expect(clearOfRectLists(100, 100, 20, 20, [[pop], [callout]], 4)).toBe(36);
  });
  it('leaves a clear word and missing lists alone', () => {
    expect(clearOfRectLists(100, 100, 20, 20, [undefined, [{ x: 400, y: 0, w: 10, h: 10 }]], 4)).toBe(100);
  });
});

// Seeded sweeps: the geometry the callout-pop-lanes e2e cases S1, S3, S5a and S5b assert on a whole scene, checked on the pure maths.
describe('pop lane, ceiling and clearance invariants (seeded sweep)', () => {
  const ROUNDS = 400;
  const rngFor = (seed: number): Sfc32 => new Sfc32([seed, 0x9e3779b9, 0x85ebca6b, 1]);
  const box = (r: Sfc32): { x: number; y: number; w: number; h: number } => ({ x: r.int(900), y: 60 + r.int(300), w: 20 + r.int(120), h: 14 + r.int(40) });

  it('popLaneLift stays on a lane (0..cap) and never lifts into a taken lane unless every lane is taken (S3, S5a)', () => {
    const r = rngFor(11);
    let nearChecks = 0;
    let lifted = 0;
    for (let i = 0; i < ROUNDS; i++) {
      const live = Array.from({ length: r.int(7) }, () => ({ x: r.int(300), y: 100 + r.int(40), ...(r.int(2) === 0 ? { lift: r.int(4) * POP_LANE_PX } : {}) }));
      const x = r.int(300);
      const y = 100 + r.int(40);
      const lift = popLaneLift(live, x, y);
      expect(lift).toBeGreaterThanOrEqual(0);
      expect(lift).toBeLessThanOrEqual(POP_MAX_LANES * POP_LANE_PX);
      expect(lift % POP_LANE_PX).toBe(0);
      if (lift > 0) lifted++;
      if (lift < POP_MAX_LANES * POP_LANE_PX) {
        // The lane it took is free: no near live pop is drawn within half a lane of the new spot.
        for (const p of live) {
          const py = p.y - (p.lift ?? 0);
          const near = Math.abs(p.x - x) < POP_NEAR_X && Math.abs(py - y) < POP_NEAR_Y;
          if (near) {
            nearChecks++;
            expect(Math.abs(py - (y - lift))).toBeGreaterThanOrEqual(POP_LANE_PX / 2);
          }
        }
      }
    }
    // Guards: the fixed seed must reach the conditional branches, or the checks above pass silently.
    expect(nearChecks).toBeGreaterThan(0);
    expect(lifted).toBeGreaterThan(0);
  });

  it('stacking pops one by one fills lanes 0..cap in order, then reuses the top lane (S1)', () => {
    const r = rngFor(12);
    for (let i = 0; i < 50; i++) {
      const x = 50 + r.int(200);
      const y = 120 + r.int(30);
      const live: { x: number; y: number; lift: number }[] = [];
      for (let n = 0; n < POP_MAX_LANES + 3; n++) {
        const lift = popLaneLift(live, x + r.int(20), y);
        expect(lift).toBe(Math.min(n, POP_MAX_LANES) * POP_LANE_PX);
        live.push({ x, y, lift });
      }
    }
  });

  it('popCeil is never above the scrim and sits at or below every chip it passes behind (S5a)', () => {
    const r = rngFor(13);
    let overlapping = 0;
    let missed = 0;
    for (let i = 0; i < ROUNDS; i++) {
      const teams = [0, 1].map(() => Array.from({ length: r.int(5) }, () => box(r)));
      const x0 = r.int(900);
      const x1 = x0 + 10 + r.int(200);
      const ceil = popCeil(teams, x0, x1);
      expect(ceil).toBeGreaterThanOrEqual(POP_CEIL_FLOOR);
      let want = POP_CEIL_FLOOR;
      for (const t of teams) for (const c of t) {
        const overlaps = x1 > c.x && x0 < c.x + c.w;
        if (overlaps) {
          overlapping++;
          expect(ceil).toBeGreaterThanOrEqual(c.y + c.h + POP_CEIL_PAD);
          want = Math.max(want, c.y + c.h + POP_CEIL_PAD);
        } else missed++;
      }
      expect(ceil).toBe(want);
    }
    expect(overlapping).toBeGreaterThan(0);
    expect(missed).toBeGreaterThan(0);
  });

  it('a call-out lifted by clearOfRectLists clears every pop rect and never moves down (S1, S3, S5b)', () => {
    const r = rngFor(14);
    const gap = 4;
    let rectsChecked = 0;
    let missingLists = 0;
    let moved = 0;
    let untouched = 0;
    for (let i = 0; i < ROUNDS; i++) {
      const lists = [0, 1].map(() => (r.int(5) === 0 ? undefined : Array.from({ length: r.int(4) }, () => box(r))));
      const cx = r.int(900);
      const halfW = 20 + r.int(50);
      const h = 14 + r.int(24);
      const bottom = 100 + r.int(300);
      const out = clearOfRectLists(cx, bottom, halfW, h, lists, gap);
      expect(out).toBeLessThanOrEqual(bottom);
      for (const l of lists) {
        if (l === undefined) missingLists++;
        for (const rc of l ?? []) {
          rectsChecked++;
          expect(overlap(cx, out, halfW, h, rc, gap)).toBe(false);
        }
      }
      if (!lists.some((l) => l?.some((rc) => overlap(cx, bottom, halfW, h, rc, gap)))) {
        untouched++;
        expect(out).toBe(bottom);
      } else if (out < bottom) moved++;
    }
    expect(rectsChecked).toBeGreaterThan(0);
    expect(missingLists).toBeGreaterThan(0);
    expect(moved).toBeGreaterThan(0);
    expect(untouched).toBeGreaterThan(0);
  });
});

describe('SNAG pop ceiling (formerly e2e ability-fx SNAG-CEIL-1)', () => {
  it('never sits above HUD y 102, and a chip row over the pop pushes it below the chip bottom', () => {
    expect(POP_CEIL_FLOOR).toBe(102);
    expect(popCeil(undefined, 0, 80)).toBeGreaterThanOrEqual(102);
    // A chip spanning y 100..120 over the pop's x range: the ceiling is its bottom (120) plus the pad.
    expect(popCeil([[{ x: 0, y: 100, w: 60, h: 20 }], []], 10, 50)).toBe(120 + POP_CEIL_PAD);
  });
});
