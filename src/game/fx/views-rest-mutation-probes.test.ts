import { describe, expect, it } from 'vitest';
import { CUTIN_ALPHA, CUTIN_MS, CUTIN_SLIDE, cutinFrame } from './cutin-gate';
import { FLASH_MIN_GAP_TICKS, FlashGate } from './flash-gate';
import { segmentCrossesRect } from './cover-line';

describe('cutinFrame timing (mutation probes)', () => {
  const f = (ms: number, reduced = false, side: -1 | 1 = 1) => cutinFrame(ms, reduced, side, { alpha: 0, dx: 0 });
  it('fades in over 120 ms (not the 180 ms fade-out length)', () => {
    expect(f(60).alpha).toBeCloseTo(CUTIN_ALPHA * 0.5, 6);
    expect(f(120).alpha).toBeCloseTo(CUTIN_ALPHA, 6);
  });
  it('fades out over the last 180 ms (not 120 ms)', () => {
    expect(f(CUTIN_MS - 90).alpha).toBeCloseTo(CUTIN_ALPHA * 0.5, 6);
    expect(f(CUTIN_MS - 150).alpha).toBeCloseTo(CUTIN_ALPHA * (150 / 180), 6);
    expect(f(CUTIN_MS).alpha).toBe(0);
  });
  it('slide eases quadratically: a quarter in leaves (3/4)^2 of the distance', () => {
    expect(f(0).dx).toBe(CUTIN_SLIDE);
    expect(f(30).dx).toBeCloseTo(CUTIN_SLIDE * 0.5625, 6);
    expect(f(120).dx).toBe(0);
    expect(f(30, false, -1).dx).toBeCloseTo(-CUTIN_SLIDE * 0.5625, 6);
  });
});

describe('FlashGate boundaries (mutation probes)', () => {
  it('a second flash on the same tick is refused', () => {
    const g = new FlashGate();
    expect(g.allow(1, 100)).toBe(true);
    expect(g.allow(1, 100)).toBe(false);
  });
  it('allows exactly at the gap', () => {
    const g = new FlashGate();
    g.allow(1, 100);
    expect(g.allow(1, 100 + FLASH_MIN_GAP_TICKS - 1)).toBe(false);
    expect(g.allow(1, 100 + FLASH_MIN_GAP_TICKS)).toBe(true);
  });
});

describe('segmentCrossesRect boundaries (mutation probes)', () => {
  const r = { x: 10, y: 10, w: 10, h: 10 };
  it('a vertical segment along the right or bottom edge does not cross', () => {
    expect(segmentCrossesRect(20, 0, 20, 30, r)).toBe(false);
    expect(segmentCrossesRect(0, 20, 30, 20, r)).toBe(false);
    expect(segmentCrossesRect(10, 0, 10, 30, r)).toBe(false);
  });
  it('a segment only grazing a corner does not cross', () => {
    expect(segmentCrossesRect(0, 20, 10, 10, r)).toBe(false);
    expect(segmentCrossesRect(0, 0, 10, 10, r)).toBe(false);
  });
  it('uses the rect height on the y axis (tall narrow rect)', () => {
    const tall = { x: 0, y: 0, w: 2, h: 100 };
    expect(segmentCrossesRect(-5, 50, 5, 50, tall)).toBe(true);
    expect(segmentCrossesRect(-5, 150, 5, 150, tall)).toBe(false);
    const wide = { x: 0, y: 0, w: 100, h: 2 };
    expect(segmentCrossesRect(50, -5, 50, 5, wide)).toBe(true);
    expect(segmentCrossesRect(150, -5, 150, 5, wide)).toBe(false);
  });
});
