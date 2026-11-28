import { describe, expect, it } from 'vitest';
import { comboRightX } from './hud-math';

describe('comboRightX', () => {
  it('is the plain margin from the right edge when the Pause button is hidden', () => {
    expect(comboRightX(1280, 24, undefined)).toBe(1256);
  });

  it('keeps the plain margin when the Pause button is clear of the counter', () => {
    expect(comboRightX(1280, 24, 1270)).toBe(1256);
  });

  it('pulls left of the Pause button with an 8 px gap when it would cover the counter', () => {
    expect(comboRightX(1280, 24, 1200)).toBe(1192);
  });

  it('floors a fractional Pause edge', () => {
    expect(comboRightX(1280, 24, 1200.5)).toBe(1192);
  });

  it('never moves right of the plain margin', () => {
    expect(comboRightX(1280, 24, 5000)).toBe(1256);
  });
});
