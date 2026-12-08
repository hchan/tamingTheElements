import { describe, expect, it } from 'vitest';
import { TURN_FLIP_MIN, TURN_FLIP_MS, TurnFlip, turnFlipScale } from './turn-flip';

describe('turnFlipScale', () => {
  it('is 1 outside the flip and dips to the minimum in the middle', () => {
    expect(turnFlipScale(-5)).toBe(1);
    expect(turnFlipScale(0)).toBe(1);
    expect(turnFlipScale(TURN_FLIP_MS / 2)).toBeCloseTo(TURN_FLIP_MIN, 10);
    expect(turnFlipScale(TURN_FLIP_MS)).toBe(1);
    expect(turnFlipScale(TURN_FLIP_MS + 500)).toBe(1);
  });
  it('is 1 for a non-finite age', () => {
    expect(turnFlipScale(Number.NaN)).toBe(1);
    expect(turnFlipScale(Infinity)).toBe(1);
    expect(turnFlipScale(-Infinity)).toBe(1);
  });
  it('never goes below the minimum', () => {
    for (let t = 0; t <= TURN_FLIP_MS; t++) expect(turnFlipScale(t)).toBeGreaterThanOrEqual(TURN_FLIP_MIN - 1e-9);
  });
});

describe('TurnFlip', () => {
  it('stays 1 while facing is steady, including the first frame', () => {
    const f = new TurnFlip();
    for (let t = 0; t < 300; t += 20) expect(f.scale(0, true, t, false)).toBe(1);
  });
  it('dips on a facing change and returns to exactly 1 by 90 ms', () => {
    const f = new TurnFlip();
    f.scale(0, false, 0, false);
    expect(f.scale(0, true, 100, false)).toBe(1);
    const mid = f.scale(0, true, 145, false);
    expect(mid).toBeLessThanOrEqual(TURN_FLIP_MIN + 1e-9);
    expect(f.scale(0, true, 190, false)).toBe(1);
    expect(f.scale(0, true, 400, false)).toBe(1);
  });
  it('restarts cleanly when it flips again mid-flip', () => {
    const f = new TurnFlip();
    f.scale(0, false, 0, false);
    f.scale(0, true, 100, false);
    expect(f.scale(0, true, 120, false)).toBeLessThan(1);
    f.scale(0, false, 130, false);
    expect(f.scale(0, false, 175, false)).toBeCloseTo(TURN_FLIP_MIN, 10);
    expect(f.scale(0, false, 220, false)).toBe(1);
  });
  it('is always 1 under reduced motion and slots are independent', () => {
    const f = new TurnFlip();
    f.scale(0, false, 0, true);
    expect(f.scale(0, true, 10, true)).toBe(1);
    f.scale(1, false, 0, false);
    f.scale(1, true, 10, false);
    expect(f.scale(2, true, 20, false)).toBe(1);
  });
  it('reset forgets the previous facing', () => {
    const f = new TurnFlip();
    f.scale(0, false, 0, false);
    f.reset(0);
    expect(f.scale(0, true, 10, false)).toBe(1);
  });
});
