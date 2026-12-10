import { describe, expect, it } from 'vitest';
import { TICK_MS } from '@core/menu-index';
import { ceilSecs, stunSecs, stunWord, TICKS_PER_SEC } from './stun-secs';

describe('stunSecs / stunWord', () => {
  it('shows tenths of a second, rounded up', () => {
    expect(stunSecs(30)).toBe('0.6s');
    expect(stunSecs(1)).toBe('0.1s');
    expect(stunSecs(1000 / TICK_MS)).toBe('1.0s');
    expect(stunSecs(51)).toBe('1.1s');
    expect(stunSecs(150)).toBe('3.0s');
  });
  it('keeps the bare word when no stun time is left', () => {
    expect(stunWord('STUN', 30)).toBe('STUN 0.6s');
    expect(stunWord('STUN', 0)).toBe('STUN');
    expect(stunWord('STUN', -4)).toBe('STUN');
  });
  it('never prints NaN and clamps zero or negative time to 0.0s', () => {
    expect(stunSecs(0)).toBe('0.0s');
    expect(stunSecs(-5)).toBe('0.0s');
    expect(stunSecs(Number.NaN)).toBe('0.0s');
    expect(stunWord('STUN', Number.NaN)).toBe('STUN');
  });
});

describe('ceilSecs / TICKS_PER_SEC', () => {
  it('rounds whole seconds up and clamps at 0', () => {
    expect(ceilSecs(0)).toBe(0);
    expect(ceilSecs(1)).toBe(1);
    expect(ceilSecs(TICKS_PER_SEC)).toBe(1);
    expect(ceilSecs(TICKS_PER_SEC + 1)).toBe(2);
    expect(ceilSecs(-5)).toBe(0);
  });
  it('returns 0 for non-finite input', () => {
    expect(ceilSecs(Number.NaN)).toBe(0);
    expect(ceilSecs(Number.POSITIVE_INFINITY)).toBe(0);
    expect(ceilSecs(Number.NEGATIVE_INFINITY)).toBe(0);
  });
  it('is derived from TICK_MS', () => {
    expect(TICKS_PER_SEC).toBe(1000 / TICK_MS);
  });
});
