import { describe, expect, it } from 'vitest';
import { aabbContainsPoint, aabbOverlap } from '../math/aabb';
import { compareNumbers, compareStrings } from '../math/compare';
import { AdvantageMeter } from '../net/advantage';
import { CatchUp, FramePacer } from '../net/pacing';
import { SIZE_MAX, SIZE_MIN, boxOfSlug, sizeHeightPx, sizeOfSlug, sizeRootPm, sizeSpeedPm, sizeWidthPx } from '../data/size';
import { holdsAllPoints, mirrorSquare } from '../board/power-points';
import type { PowerPoint } from '../board/power-points';
import { BOARD_SIZE } from '../board/board';
import type { Piece } from '../board/board';

describe('compare', () => {
  it('equal strings compare 0, ordered ones -1 and 1', () => {
    expect([compareStrings('a', 'a'), compareStrings('a', 'b'), compareStrings('b', 'a')]).toEqual([0, -1, 1]);
  });
  it('numbers are ascending (negative when a < b)', () => {
    expect([compareNumbers(1, 4), compareNumbers(4, 1), compareNumbers(2, 2)]).toEqual([-3, 3, 0]);
  });
});

describe('aabb', () => {
  const a = { x: 0, y: 0, w: 10, h: 10 };
  it('touching edges do not overlap on either axis, either side', () => {
    expect(aabbOverlap(a, { x: 10, y: 0, w: 5, h: 5 })).toBe(false);
    expect(aabbOverlap({ x: 10, y: 0, w: 5, h: 5 }, a)).toBe(false);
    expect(aabbOverlap(a, { x: 0, y: 10, w: 5, h: 5 })).toBe(false);
    expect(aabbOverlap({ x: 0, y: 10, w: 5, h: 5 }, a)).toBe(false);
    expect(aabbOverlap(a, { x: 9, y: 9, w: 5, h: 5 })).toBe(true);
  });
  it('point containment is inclusive at the top-left and exclusive at the far edges', () => {
    expect(aabbContainsPoint(a, 0, 0)).toBe(true);
    expect(aabbContainsPoint(a, 10, 5)).toBe(false);
    expect(aabbContainsPoint(a, 5, 10)).toBe(false);
    expect(aabbContainsPoint(a, 9, 9)).toBe(true);
    expect(aabbContainsPoint(a, -1, 5)).toBe(false);
    expect(aabbContainsPoint(a, 5, -1)).toBe(false);
  });
});

describe('AdvantageMeter', () => {
  it('averages over exactly the last 16 samples and rounds to nearest', () => {
    const m = new AdvantageMeter();
    for (let i = 0; i < 16; i++) m.sample(i, 1);
    expect(m.value()).toBe(1);
    m.sample(16, 17); // replaces slot 0: sum 32 over 16 samples
    expect(m.value()).toBe(2);
    const w = new AdvantageMeter();
    for (let i = 0; i < 16; i++) w.sample(i, i * 10); // sum 1200 over 16: 75
    expect(w.value()).toBe(75);
    w.sample(16, 0); // drops the 0 at slot 0: still 1200 / 16
    expect(w.value()).toBe(75);
    const r = new AdvantageMeter();
    r.sample(0, 1);
    r.sample(1, 2);
    expect(r.value()).toBe(2); // 1.5 rounds up
  });
  it('is 0 with no samples', () => {
    expect(new AdvantageMeter().value()).toBe(0);
  });
});

describe('FramePacer and CatchUp', () => {
  it('skips only above the threshold, on every 4th frame', () => {
    const p = new FramePacer();
    expect([1, 1, 1, 1].map((a) => p.shouldSkip(a))).toEqual([false, false, false, false]);
    const q = new FramePacer();
    expect([2, 2, 2, 2].map((a) => q.shouldSkip(a))).toEqual([false, false, false, true]);
    expect(q.skipped).toBe(1);
    const e = new FramePacer(1, 2);
    expect([5, 5, 5, 5].map((a) => e.shouldSkip(a))).toEqual([false, true, false, true]);
  });
  it('debt is capped, repaid one per extra step, and never owed without a step', () => {
    const c = new CatchUp(2);
    expect(c.tick(false)).toBe(false);
    expect(c.owed).toBe(1);
    c.tick(false);
    c.tick(false);
    expect(c.owed).toBe(2);
    expect(c.tick(true)).toBe(true);
    c.paid(false);
    expect(c.owed).toBe(2);
    c.paid(true);
    expect(c.owed).toBe(1);
    expect(new CatchUp(2).tick(true)).toBe(false);
  });
});

describe('size helpers', () => {
  it('clamps unlisted slugs to 100 and keeps the speed and root floors', () => {
    expect(sizeOfSlug('no-such-hero')).toBe(100);
    expect(SIZE_MIN).toBe(50);
    expect(SIZE_MAX).toBe(400);
    expect(sizeSpeedPm(400)).toBe(300);
    expect(sizeRootPm(400)).toBe(400);
  });
  it('pixel edges floor', () => {
    expect(sizeWidthPx(33)).toBe(26);
    expect(sizeHeightPx(33)).toBe(26);
    expect(boxOfSlug('ouroth')).toEqual([200, 90]);
    expect(boxOfSlug('hyalia')).toEqual([100, 160]);
  });
});

describe('power points', () => {
  const pts: PowerPoint[] = Array.from({ length: 6 }, (_, i) => ({ x: i, y: 1, element: 'fire' as const }));
  const piece = (x: number, hp: number): Piece => ({ side: 'a', x, y: 1, hp }) as unknown as Piece;
  it('mirror is the point reflection', () => {
    const [mx, my] = mirrorSquare(0, 1);
    expect([mx, my]).toEqual([BOARD_SIZE - 1, BOARD_SIZE - 2]);
    const [bx, by] = mirrorSquare(mx, my);
    expect([bx, by]).toEqual([0, 1]);
    expect(mx).not.toBe(0);
  });
  it('holding all six needs living pieces on each', () => {
    const live = pts.map((p) => piece(p.x, 5));
    expect(holdsAllPoints(pts, live, 'a' as never)).toBe(true);
    const dead = live.map((p, i) => (i === 0 ? { ...p, hp: 0 } : p));
    expect(holdsAllPoints(pts, dead, 'a' as never)).toBe(false);
  });
});
