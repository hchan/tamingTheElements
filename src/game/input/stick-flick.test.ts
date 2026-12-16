import { describe, expect, it } from 'vitest';
import { STICK_FLICK_DEADZONE, createStickFlick } from './stick-flick';

describe('stick flick', () => {
  it('fires once per flick, not while held', () => {
    const f = createStickFlick();
    expect(f.update(0, 0)).toBe(false);
    expect(f.update(0.9, 0)).toBe(true);
    expect(f.update(0.9, 0)).toBe(false);
    expect(f.update(0, 0.8)).toBe(false);
  });
  it('re-arms inside the deadzone', () => {
    const f = createStickFlick();
    expect(f.update(0, 1)).toBe(true);
    expect(f.update(0.1, 0.1)).toBe(false);
    expect(f.update(-1, 0)).toBe(true);
  });
  it('never fires inside the deadzone', () => {
    const f = createStickFlick();
    expect(f.update(STICK_FLICK_DEADZONE, 0)).toBe(false);
    expect(f.update(0.3, -0.3)).toBe(false);
  });
});
