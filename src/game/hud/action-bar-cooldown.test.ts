import { describe, expect, it } from 'vitest';
import { COOLDOWN_ALPHA, READY_FLASH_ALPHA, READY_FLASH_MS, cooldownLook, cooldownSweep } from './action-bar-cooldown';

describe('cooldownSweep', () => {
  it('at 0 covers the whole box from top-centre', () => {
    expect(cooldownSweep(0, 0, 0, 100)).toEqual([50, 0, 50, 50, 50, 0, 100, 0, 100, 100, 0, 100, 0, 0]);
  });
  it('hits the clockwise corners at 1/8, 3/8, 5/8, 7/8', () => {
    expect(cooldownSweep(0.375, 0, 0, 100).slice(2, 6)).toEqual([50, 50, 100, 100]);
    expect(cooldownSweep(0.5, 0, 0, 100).slice(2, 6)).toEqual([50, 50, 50, 100]);
    expect(cooldownSweep(0.75, 0, 0, 100)).toEqual([50, 0, 50, 50, 0, 50, 0, 0]);
  });
  it('shrinks to a sliver near 1 and clamps out-of-range progress', () => {
    expect(cooldownSweep(1, 0, 0, 100)).toEqual([50, 0, 50, 50, 50, 0]);
    expect(cooldownSweep(2, 0, 0, 100)).toEqual(cooldownSweep(1, 0, 0, 100));
    expect(cooldownSweep(-1, 0, 0, 100)).toEqual(cooldownSweep(0, 0, 0, 100));
  });
  it('offsets by x and y', () => {
    expect(cooldownSweep(0, 10, 20, 100)[0]).toBe(60);
    expect(cooldownSweep(0, 10, 20, 100)[1]).toBe(20);
  });
});

const BOX = { x: 0, y: 0, size: 40 };

describe('cooldownLook', () => {
  it('has no fill and no flash for a ready box with no flash pending', () => {
    expect(cooldownLook(1, false, BOX, -1, false)).toEqual({ fill: undefined, fillAlpha: COOLDOWN_ALPHA, flashAlpha: 0, pulse: 0 });
  });
  it('sweeps while cooling and shades whole when disabled or reduced', () => {
    expect(cooldownLook(0.5, false, BOX, -1, false).fill).toEqual(cooldownSweep(0.5, 0, 0, 40));
    const whole = [0, 0, 40, 0, 40, 40, 0, 40];
    expect(cooldownLook(1, true, BOX, -1, false).fill).toEqual(whole);
    expect(cooldownLook(0.5, false, BOX, -1, true).fill).toEqual(whole);
  });
  it('flash starts at full alpha, eases out and ends at READY_FLASH_MS', () => {
    expect(cooldownLook(1, false, BOX, 0, false)).toMatchObject({ flashAlpha: READY_FLASH_ALPHA, pulse: 1 });
    const mid = cooldownLook(1, false, BOX, READY_FLASH_MS / 2, false);
    expect(mid.pulse).toBeCloseTo(0.125);
    expect(mid.flashAlpha).toBeCloseTo(READY_FLASH_ALPHA * 0.125);
    expect(cooldownLook(1, false, BOX, READY_FLASH_MS, false).pulse).toBe(0);
  });
  it('no flash under reduced motion or when disabled', () => {
    expect(cooldownLook(1, false, BOX, 0, true).flashAlpha).toBe(0);
    expect(cooldownLook(1, true, BOX, 0, false).flashAlpha).toBe(0);
  });
});

describe('cooldownSweep boundaries (mutation-probe-hud-ui-1216)', () => {
  it('exactly 1/8 is already on the right edge (second segment)', () => {
    expect(cooldownSweep(0.125, 0, 0, 100)).toHaveLength(12);
  });
  it('just under 3/8 and at 0.39 sit on different sides of the corner', () => {
    expect(cooldownSweep(0.37, 0, 0, 100).slice(4, 6)[0]).toBe(100);
    const p = cooldownSweep(0.39, 0, 0, 100);
    expect(p[4]).toBeCloseTo(94, 6);
    expect(p[5]).toBe(100);
  });
});
