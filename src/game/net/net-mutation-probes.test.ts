import { describe, expect, it } from 'vitest';
import { CorrectionSmoother } from './correction-smoother';
import { CORRECTION_DECAY, CORRECTION_MAX_PX, CORRECTION_MIN_PX, driverLimits } from './online-tuning';

type Drawn = { x: number; y: number; px: number; py: number };
const at = (x: number, y: number, step = 1): Drawn => ({ x, y, px: x - step, py: y });

/** Frame one draws (100, 100) moving 1 px/tick; frame two is a rollback frame one tick later. */
function rollback(second: Drawn, first: Drawn = at(100, 100)): Drawn {
  const s = new CorrectionSmoother();
  s.begin(0, 1); s.apply(1, first);
  s.begin(1, 2); s.apply(1, second);
  return second;
}

describe('CorrectionSmoother boundaries', () => {
  it('blends a correction of exactly CORRECTION_MIN_PX on x, and ignores one just below', () => {
    const a = rollback(at(101 - CORRECTION_MIN_PX, 100));
    expect(a.x).toBeCloseTo(101 - CORRECTION_MIN_PX + CORRECTION_MIN_PX * CORRECTION_DECAY, 5);
    const b = rollback(at(101 - (CORRECTION_MIN_PX - 0.1), 100));
    expect(b.x).toBeCloseTo(101 - (CORRECTION_MIN_PX - 0.1), 5);
  });

  it('blends a y correction of exactly CORRECTION_MIN_PX and shifts py with y', () => {
    const c = rollback({ x: 101, y: 100 - CORRECTION_MIN_PX, px: 100, py: 100 - CORRECTION_MIN_PX });
    const want = 100 - CORRECTION_MIN_PX + CORRECTION_MIN_PX * CORRECTION_DECAY;
    expect(c.y).toBeCloseTo(want, 5);
    expect(c.py).toBeCloseTo(want, 5);
  });

  it('blends a correction of exactly CORRECTION_MAX_PX (only larger is a teleport), on x and on y', () => {
    const a = rollback(at(101 - CORRECTION_MAX_PX, 100));
    expect(a.x).toBeCloseTo(101 - CORRECTION_MAX_PX + CORRECTION_MAX_PX * CORRECTION_DECAY, 5);
    const b = rollback({ x: 101, y: 100 - CORRECTION_MAX_PX, px: 100, py: 100 - CORRECTION_MAX_PX });
    expect(b.y).toBeCloseTo(100 - CORRECTION_MAX_PX + CORRECTION_MAX_PX * CORRECTION_DECAY, 5);
    const t = rollback({ x: 101, y: 100 - CORRECTION_MAX_PX - 1, px: 100, py: 100 - CORRECTION_MAX_PX - 1 });
    expect(t.y).toBe(100 - CORRECTION_MAX_PX - 1);
  });

  it('a sim tick that went backwards counts as zero steps advanced, not negative', () => {
    const s = new CorrectionSmoother();
    s.begin(0, 5); s.apply(1, at(100, 100, 5));
    s.begin(1, 3); const c = at(100, 100, 5); s.apply(1, c);
    expect(c.x).toBe(100);
  });
});

describe('driverLimits', () => {
  it('online repays up to 1000 ms and 50 ticks per frame; offline sets nothing', () => {
    expect(driverLimits(true)).toEqual({ maxFrameMs: 1000, maxStepsPerFrame: 50 });
    expect(driverLimits(false)).toEqual({});
  });
});
