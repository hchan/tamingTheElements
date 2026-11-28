import { describe, expect, it } from 'vitest';
import { CAMERA_EDGE_GUARD, keepInView, type CameraInput } from './arena-camera';

const base: CameraInput = { x1: 1000, x2: 1100, worldWidth: 3000, viewWidth: 1280 };

describe('keepInView', () => {
  it('leaves a centre alone when both fighters are already inside the guard', () => {
    expect(keepInView(1050, 1, base)).toBe(1050);
  });

  it('shifts the centre right just far enough to keep a fighter the guard inside the right edge', () => {
    const i = { ...base, x1: 1900, x2: 2000 };
    const c = keepInView(1000, 1, i);
    expect(c + 640).toBe(2000 + CAMERA_EDGE_GUARD);
  });

  it('shifts the centre left for a fighter near the left edge', () => {
    const i = { ...base, x1: 900, x2: 1000 };
    const c = keepInView(1800, 1, i);
    expect(c - 640).toBe(900 - CAMERA_EDGE_GUARD);
  });

  it('leaves the centre alone when both fighters cannot fit', () => {
    const i = { ...base, x1: 200, x2: 1400 };
    expect(keepInView(800, 1, i)).toBe(800);
  });

  it('re-clamps to the world walls', () => {
    const i = { ...base, x1: 2950, x2: 2990 };
    expect(keepInView(1000, 1, i)).toBe(3000 - 640);
  });
});
