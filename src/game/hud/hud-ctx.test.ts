import { describe, expect, it } from 'vitest';
import { NOMINAL_FRAME_MS, newHudFlags } from './hud-ctx';

describe('newHudFlags', () => {
  it('starts with accessibility prefs off and the Classic plates', () => {
    const f = newHudFlags();
    expect(f.highContrast).toBe(false);
    expect(f.reduceMotion).toBe(false);
    expect(f.arcade).toBe(false);
  });

  it('starts at frame 0 with a 60 fps frame time', () => {
    const f = newHudFlags();
    expect(f.frame).toBe(0);
    expect(f.frameMs).toBe(NOMINAL_FRAME_MS);
  });

  it('returns a fresh object each call so scenes never share flags', () => {
    const a = newHudFlags();
    const b = newHudFlags();
    a.frame = 5;
    a.arcade = true;
    expect(b.frame).toBe(0);
    expect(b.arcade).toBe(false);
    expect(a).not.toBe(b);
  });
});
