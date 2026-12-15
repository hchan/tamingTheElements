import { describe, expect, it } from 'vitest';
import { DAY_END_H, DAY_START_H, isDaytime } from '../../tools/ci/push-deadline-logic';

describe('isDaytime boundaries', () => {
  it('includes the start hour and excludes the end hour', () => {
    expect(isDaytime(DAY_START_H)).toBe(true);
    expect(isDaytime(DAY_END_H)).toBe(false);
  });
  it('is false just before the start and true just before the end', () => {
    expect(isDaytime(DAY_START_H - 0.5)).toBe(false);
    expect(isDaytime(DAY_START_H + 0.5)).toBe(true);
    expect(isDaytime(DAY_END_H - 0.5)).toBe(true);
    expect(isDaytime(DAY_END_H + 0.5)).toBe(false);
  });
  it('is false at midnight and true at noon', () => {
    expect(isDaytime(0)).toBe(false);
    expect(isDaytime(12)).toBe(true);
  });
});
