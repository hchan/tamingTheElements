import { describe, expect, it } from 'vitest';
import { BACKWARD_WALK_PM, DASH_CURVE_PM, DASH_TICKS } from '../../../data/arcade';
import { approachWalk, backwardWalkX, dashCurvePm } from './walk';

// Mutation audit (1218t) of walk.ts: boundaries and branch picks the existing walk.test.ts leaves loose.

describe('approachWalk branch picks (speed 1000)', () => {
  it('a slow-down on the same side brakes (334), not accelerates', () => {
    expect(approachWalk(1000, 500, 1000)).toBe(666);
    expect(approachWalk(-1000, -500, 1000)).toBe(-666);
  });
  it('a speed-up on the same side accelerates (350), a bigger target in the negative too', () => {
    expect(approachWalk(500, 1000, 1000)).toBe(850);
    expect(approachWalk(-500, -1000, 1000)).toBe(-850);
  });
  it('a reversal uses the turn rate (700) in both directions and from a near-zero cur', () => {
    expect(approachWalk(-1000, 1000, 1000)).toBe(-300);
    expect(approachWalk(1000, -1000, 1000)).toBe(300);
    expect(approachWalk(1, -1000, 1000)).toBe(-699);
  });
  it('cur 0 is not a reversal: it starts with the accel rate both ways', () => {
    expect(approachWalk(0, -1000, 1000)).toBe(-350);
    expect(approachWalk(0, 1000, 1000)).toBe(350);
  });
  it('braking from rest-side to a zero target moves by the brake step and lands exactly at 0 when within it', () => {
    expect(approachWalk(-1000, 0, 1000)).toBe(-666);
    expect(approachWalk(334, 0, 1000)).toBe(0);
    expect(approachWalk(-334, 0, 1000)).toBe(0);
    expect(approachWalk(335, 0, 1000)).toBe(1);
    expect(approachWalk(-335, 0, 1000)).toBe(-1);
  });
  it('scales the step with speed', () => {
    expect(approachWalk(0, 10, 4)).toBe(1.4);
    expect(approachWalk(0, -10, 4)).toBe(-1.4);
  });
});

describe('dashCurvePm bounds', () => {
  it('returns the table entry at every 1-based tick, including the last', () => {
    for (let t = 1; t <= DASH_TICKS; t++) expect(dashCurvePm(t)).toBe(DASH_CURVE_PM[t - 1]);
    expect(dashCurvePm(2)).toBe(1450);
    expect(dashCurvePm(DASH_TICKS)).toBe(350);
  });
  it('is 1000 outside the range, also for negatives', () => {
    expect(dashCurvePm(-3)).toBe(1000);
    expect(dashCurvePm(0)).toBe(1000);
    expect(dashCurvePm(DASH_TICKS + 1)).toBe(1000);
  });
});

describe('backwardWalkX edges', () => {
  it('a zero target stays zero and a foe on the left keeps a leftward walk full', () => {
    expect(backwardWalkX(300, 1700, 0)).toBe(0);
    expect(backwardWalkX(300, 300, 7)).toBe(7);
    expect(backwardWalkX(1700, 300, -7)).toBe(-7);
  });
  it('a foe one px away still decides the side', () => {
    expect(backwardWalkX(300, 301, 8)).toBe(8);
    expect(backwardWalkX(300, 301, -8)).toBe((-8 * BACKWARD_WALK_PM) / 1000);
    expect(backwardWalkX(300, 299, 8)).toBe((8 * BACKWARD_WALK_PM) / 1000);
    expect(backwardWalkX(300, 299, -8)).toBe(-8);
  });
});
