import { describe, expect, it } from 'vitest';
import { RELEASE_MS } from '../fx/cc-fx';
import { CC_DOWNED_OY, CC_DOWNED_ROT, applyCcRelease, ccStyleOf } from './cc-pose';
import { freshPose as fresh } from './pose-math-kit';

// Pins the 'downed rise tilt follows the smoothstep' test of tests/e2e/cc-fx-shot.spec.ts (ideas/done/e2e-trophy-move-ccfx-1223.md).
// Expected values are worked by hand: with 10 rise ticks (200 ms) and the tip 75 deg / 10 px, the smoothstep s(f) = f^2 (3 - 2f) of the remaining
// fraction f gives f = 0.8 -> 0.896, f = 0.5 -> 0.5, f = 0.3 -> 0.216.
describe('downed rise tilt (smoothstep from the tip)', () => {
  const TICK_MS = 20;
  const at = (tick: number) => {
    const p = fresh();
    applyCcRelease(p, 'rise', 'legged', ccStyleOf('x'), tick * TICK_MS, 1, false);
    return p;
  };
  it('the rise beat lasts 10 ticks and starts at the 75 degree tip', () => {
    expect(RELEASE_MS['rise']).toBe(10 * TICK_MS);
    expect(CC_DOWNED_ROT).toBe(75);
    expect(at(0).rot).toBeCloseTo(75, 6);
  });
  it('ticks 2, 5 and 7 sit at 67.2, 37.5 and 16.2 degrees; the last tick is upright', () => {
    expect(at(2).rot).toBeCloseTo(67.2, 6);
    expect(at(5).rot).toBeCloseTo(37.5, 6);
    expect(at(7).rot).toBeCloseTo(16.2, 6);
    expect(at(10).rot).toBe(0);
    expect(at(2).oy).toBeCloseTo(CC_DOWNED_OY * 0.896, 6);
  });
  it('a caster facing left tips the other way by the same amount', () => {
    const p = fresh();
    applyCcRelease(p, 'rise', 'legged', ccStyleOf('x'), 5 * TICK_MS, -1, false);
    expect(p.rot).toBeCloseTo(-37.5, 6);
  });
});
