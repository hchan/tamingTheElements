import { describe, expect, it } from 'vitest';
import { STICK_FLICK_DEADZONE, createStickFlick } from './stick-flick';

describe('stick-flick audit 1218l', () => {
  it('fires once on leaving the deadzone and re-arms inside it', () => {
    expect(STICK_FLICK_DEADZONE).toBe(0.4);
    const f = createStickFlick();
    expect(f.update(0.4, 0)).toBe(false);
    expect(f.update(0, -0.4)).toBe(false);
    expect(f.update(0.41, 0)).toBe(true);
    expect(f.update(0.9, 0)).toBe(false);
    expect(f.update(0, 0.9)).toBe(false);
    expect(f.update(0.1, 0.1)).toBe(false);
    expect(f.update(0, 0.5)).toBe(true);
    expect(f.update(0, 0)).toBe(false);
    expect(f.update(-0.5, 0)).toBe(true);
    expect(f.update(0, 0)).toBe(false);
    expect(f.update(0, -0.5)).toBe(true);
  });
  it('uses a custom deadzone', () => {
    const f = createStickFlick(0.8);
    expect(f.update(0.7, 0.7)).toBe(false);
    expect(f.update(0.85, 0)).toBe(true);
  });
});
