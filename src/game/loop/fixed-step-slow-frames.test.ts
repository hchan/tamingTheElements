import { describe, expect, it } from 'vitest';
import { FixedStepDriver, MAX_STEPS_PER_FRAME, STEP_MS } from './fixed-step-driver';

/** Ticks per wall second when every frame takes `frameMs` (a starved software-GL page). */
function ticksPerSecond(frameMs: number): number {
  let t = 0;
  let ticks = 0;
  const d = new FixedStepDriver({ tick: () => ticks++, now: () => t });
  for (let i = 0; i < 60_000 / frameMs; i++) {
    t += frameMs;
    d.frame(t);
  }
  return ticks / 60;
}

// Why the live browser match (300 ticks, nominal 6 s) took 22-58 s on a starved machine: a page that renders at 1-2 fps
// is capped at MAX_STEPS_PER_FRAME ticks per frame, so the sim runs at 5-10 ticks/s instead of 50 (measurement, this driver).
describe('FixedStepDriver on very slow frames', () => {
  it('runs at real time while frames are fast enough for the step cap', () => {
    expect(ticksPerSecond(100)).toBeCloseTo(50, 0);
  });
  it('is capped at MAX_STEPS_PER_FRAME ticks per frame when frames are slower than that', () => {
    expect(ticksPerSecond(500)).toBeCloseTo((1000 / 500) * MAX_STEPS_PER_FRAME, 0);
    expect(ticksPerSecond(1000)).toBeCloseTo((1000 / 1000) * MAX_STEPS_PER_FRAME, 0);
    expect(300 / ticksPerSecond(1000)).toBeGreaterThan(55); // the 58 s observed run
    expect(STEP_MS * MAX_STEPS_PER_FRAME).toBe(100);
  });
});
