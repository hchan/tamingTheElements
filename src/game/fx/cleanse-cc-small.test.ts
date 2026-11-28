import { describe, expect, it } from 'vitest';
import { CLEANSE_TICKS, cleanseProgress } from './cleanse-fx';
import { ccHidesGround } from './cc-fx';

describe('cleanseProgress', () => {
  it('runs 0..1 over the scene and clamps', () => {
    expect(cleanseProgress(0, false)).toBe(0);
    expect(cleanseProgress(CLEANSE_TICKS / 2, false)).toBeCloseTo(0.5, 6);
    expect(cleanseProgress(CLEANSE_TICKS * 3, false)).toBe(1);
    expect(cleanseProgress(-5, false)).toBe(0);
  });
  it('is a still mid-scene frame in reduced motion', () => {
    expect(cleanseProgress(0, true)).toBe(0.5);
    expect(cleanseProgress(30, true)).toBe(0.5);
  });
});

describe('ccHidesGround', () => {
  it('hides the ground parts only under mire', () => {
    expect(ccHidesGround('mired')).toBe(true);
    expect(ccHidesGround('none')).toBe(false);
    expect(ccHidesGround('locked')).toBe(false);
  });
});
