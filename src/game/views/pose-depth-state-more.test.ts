import { describe, expect, it } from 'vitest';
import { CAST_HOLD_MS, CAST_Z, DOLLY_MAX, DROP_K, SUPER_HOLD_MS } from './pose-depth';
import { PoseDepthState } from './pose-depth-state';
import { PoseClock } from './pose-layer-types';
import type { Pose } from './pose-math';

function setup(): { clk: PoseClock; st: PoseDepthState } {
  const clk = new PoseClock();
  clk.fxDt = 16;
  return { clk, st: new PoseDepthState(clk) };
}
const pose = (): Pose => ({ ox: 0, oy: 0, rot: 0, sx: 1, sy: 1, alpha: 1 });
const settle = (st: PoseDepthState, slot: number, boxed = true): void => {
  for (let i = 0; i < 300; i++) st.step(slot, pose(), 100, boxed);
};

describe('PoseDepthState (more)', () => {
  it('a hold ends exactly at its end time and not one ms before', () => {
    const { clk, st } = setup();
    clk.fxMs = 1000;
    st.holdSuper(3);
    clk.fxMs = 1000 + SUPER_HOLD_MS - 1;
    st.expireHolds();
    settle(st, 3);
    expect(st.z[3]).toBeGreaterThan(0.9);
    clk.fxMs = 1000 + SUPER_HOLD_MS;
    st.expireHolds();
    settle(st, 3);
    expect(st.z[3]).toBe(0);
  });

  it('expiring while another slot was never held does not stop the held slot from expiring later', () => {
    const { clk, st } = setup();
    clk.fxMs = 100;
    st.holdSuper(1);
    clk.fxMs = 150;
    st.expireHolds();
    clk.fxMs = 600;
    st.expireHolds();
    settle(st, 1);
    expect(st.z[1]).toBe(0);
  });

  it('holding again before expiry does not leave a stale hold after one expiry', () => {
    const { clk, st } = setup();
    st.holdSuper(2);
    st.holdSuper(2);
    clk.fxMs = SUPER_HOLD_MS + 5;
    st.expireHolds();
    settle(st, 2);
    expect(st.z[2]).toBe(0);
  });

  it('an equal-strength pulse replaces the running one; a weaker one at exactly the window end replaces too', () => {
    const { clk, st } = setup();
    st.castPulse(0, 0.5);
    clk.fxMs = 100;
    st.castPulse(0, 0.5);
    expect(st.castAt[0]).toBe(100);
    st.castPulse(0, 0.25);
    expect(st.castAt[0]).toBe(100);
    clk.fxMs = 100 + CAST_HOLD_MS;
    st.castPulse(0, 0.25);
    expect(st.castAt[0]).toBe(100 + CAST_HOLD_MS);
  });

  it('a pulse keeps the level it was given: a weaker one after it is refused, a stronger one is taken', () => {
    const { clk, st } = setup();
    st.castPulse(6, 0.8);
    clk.fxMs = 50;
    st.castPulse(6, 0.5);
    expect(st.castAt[6]).toBe(0);
    st.castPulse(6, 0.9);
    expect(st.castAt[6]).toBe(50);
  });

  it('a cast pulse lifts depth to its level, and it ends after the window', () => {
    const { clk, st } = setup();
    st.castPulse(7, CAST_Z);
    for (let i = 0; i < 40; i++) st.step(7, pose(), 100, true);
    expect(st.z[7]).toBeCloseTo(CAST_Z, 2);
    clk.fxMs = CAST_HOLD_MS;
    settle(st, 7);
    expect(st.z[7]).toBe(0);
  });

  it('reset releases a hold so depth falls back to zero', () => {
    const { st } = setup();
    st.holdSuper(8);
    settle(st, 8);
    expect(st.z[8]).toBeGreaterThan(0.9);
    st.reset(8);
    expect(st.z[8]).toBe(0);
    settle(st, 8);
    expect(st.z[8]).toBe(0);
    expect(st.dolly[8]).toBe(1);
  });

  it('hide releases a hold and clears the dolly, and a later expire is harmless to other slots', () => {
    const { clk, st } = setup();
    st.holdSuper(9);
    st.holdSuper(10);
    settle(st, 9, false);
    expect(st.dolly[9]).toBeGreaterThan(1);
    st.hide(9);
    expect(st.dolly[9]).toBe(1);
    expect(st.z[9]).toBe(0);
    settle(st, 9, false);
    expect(st.z[9]).toBe(0);
    settle(st, 10);
    expect(st.z[10]).toBeGreaterThan(0.9);
    clk.fxMs = SUPER_HOLD_MS + 1;
    st.expireHolds();
    settle(st, 10);
    expect(st.z[10]).toBe(0);
  });

  it('boxed rigs only drop; unboxed rigs also grow by the dolly', () => {
    const { st } = setup();
    st.holdSuper(11);
    st.holdSuper(12);
    const boxed = pose();
    const free = pose();
    for (let i = 0; i < 300; i++) {
      boxed.oy = 0;
      boxed.sx = boxed.sy = 1;
      st.step(11, boxed, 100, true);
      free.oy = 0;
      free.sx = free.sy = 1;
      st.step(12, free, 100, false);
    }
    expect(boxed.sx).toBe(1);
    expect(st.dolly[11]).toBe(1);
    expect(boxed.oy).toBeCloseTo(DROP_K * 100, 3);
    expect(free.sx).toBeCloseTo(1 + DOLLY_MAX, 3);
    expect(free.sy).toBeCloseTo(1 + DOLLY_MAX, 3);
    expect(st.dolly[12]).toBeCloseTo(1 + DOLLY_MAX, 3);
  });

  it('slots are independent', () => {
    const { st } = setup();
    st.holdSuper(20);
    settle(st, 20);
    settle(st, 21);
    expect(st.z[20]).toBeGreaterThan(0.9);
    expect(st.z[21]).toBe(0);
  });
});
