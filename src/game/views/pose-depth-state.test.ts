import { describe, expect, it } from 'vitest';
import { CAST_HOLD_MS, CAST_Z, SUPER_HOLD_MS, SUPER_Z } from './pose-depth';
import { PoseDepthState } from './pose-depth-state';
import { PoseClock } from './pose-layer-types';
import type { Pose } from './pose-math';

function setup(): { clk: PoseClock; st: PoseDepthState } {
  const clk = new PoseClock();
  clk.fxDt = 16;
  return { clk, st: new PoseDepthState(clk) };
}
const pose = (): Pose => ({ ox: 0, oy: 0, rot: 0, sx: 1, sy: 1, alpha: 1 });

describe('PoseDepthState', () => {
  it('starts flat with no dolly', () => {
    const { st } = setup();
    expect(st.z[3]).toBe(0);
    expect(st.dolly[3]).toBe(1);
  });

  it('a super hold raises depth toward SUPER_Z and expires after SUPER_HOLD_MS', () => {
    const { clk, st } = setup();
    st.holdSuper(2);
    for (let i = 0; i < 30; i++) st.step(2, pose(), 100, true);
    expect(st.z[2]).toBeGreaterThan(SUPER_Z * 0.9);
    clk.fxMs = SUPER_HOLD_MS + 1;
    st.expireHolds();
    for (let i = 0; i < 200; i++) st.step(2, pose(), 100, true);
    expect(st.z[2]).toBe(0);
  });

  it('a held super is not released before its time is up', () => {
    const { clk, st } = setup();
    st.holdSuper(1);
    clk.fxMs = SUPER_HOLD_MS - 1;
    st.expireHolds();
    st.step(1, pose(), 100, true);
    expect(st.z[1]).toBeCloseTo(0.2340716571, 8);
  });

  it('a weaker cast pulse never replaces a stronger one still running', () => {
    const { clk, st } = setup();
    st.castPulse(0, CAST_Z);
    clk.fxMs = CAST_HOLD_MS - 10;
    st.castPulse(0, CAST_Z / 2);
    expect(st.castAt[0]).toBe(0);
    clk.fxMs = CAST_HOLD_MS + 10;
    st.castPulse(0, CAST_Z / 2);
    expect(st.castAt[0]).toBe(CAST_HOLD_MS + 10);
  });

  it('reset and hide flatten the slot; hide keeps the cast pulse, reset clears it', () => {
    const { st } = setup();
    st.holdSuper(4);
    st.castPulse(4, CAST_Z);
    st.step(4, pose(), 100, true);
    st.hide(4);
    expect(st.z[4]).toBe(0);
    expect(st.castAt[4]).toBe(0);
    st.reset(4);
    expect(st.castAt[4]).toBe(-1e9);
    expect(st.dolly[4]).toBe(1);
  });

  it('reduced motion keeps depth at zero even while held', () => {
    const { clk, st } = setup();
    clk.reduced = true;
    st.holdSuper(5);
    for (let i = 0; i < 20; i++) st.step(5, pose(), 100, false);
    expect(st.z[5]).toBe(0);
  });
});
