import { describe, expect, it } from 'vitest';
import { STICK_FLICK_DEADZONE, createStickFlick } from './stick-flick';

describe('stick-flick audit 1218bf', () => {
  it('stays disarmed while the stick remains outside, even when it jumps axes', () => {
    const f = createStickFlick();
    expect(f.update(0.9, 0)).toBe(true);
    expect(f.update(0, -0.9)).toBe(false);
    expect(f.update(-0.9, 0.9)).toBe(false);
    expect(f.update(0, 0)).toBe(false);
    expect(f.update(0, 0.9)).toBe(true);
  });
  it('tests each axis against the deadzone separately, not by magnitude', () => {
    const f = createStickFlick();
    expect(f.update(0.3, 0.3)).toBe(false); // magnitude 0.42 is over 0.4 but neither axis is
    expect(f.update(-0.41, 0)).toBe(true);
  });
  it('honours a custom deadzone on both axes', () => {
    const f = createStickFlick(0.8);
    expect(f.update(0.7, -0.7)).toBe(false);
    expect(f.update(0, -0.81)).toBe(true);
    expect(f.update(0.8, 0)).toBe(false);
    expect(f.update(0.81, 0)).toBe(true); // 0.8 is inside the deadzone so it re-armed
  });
  it('keeps independent state per detector and the default is 0.4', () => {
    const a = createStickFlick();
    const b = createStickFlick();
    expect(STICK_FLICK_DEADZONE).toBe(0.4);
    expect(a.update(1, 0)).toBe(true);
    expect(b.update(1, 0)).toBe(true);
    expect(a.update(1, 0)).toBe(false);
  });
});
