import { describe, expect, it } from 'vitest';
import { ceilSecs, stunSecs, stunWord, TICKS_PER_SEC } from './stun-secs';

describe('stun-secs audit 1218ar', () => {
  it('reads infinite stun as 0.0s, never a printed Infinity', () => {
    expect(stunSecs(Number.POSITIVE_INFINITY)).toBe('0.0s');
    expect(stunSecs(Number.NEGATIVE_INFINITY)).toBe('0.0s');
    expect(stunWord('STUN', Number.POSITIVE_INFINITY)).toBe('STUN 0.0s');
  });
  it('rounds up exactly at tenth boundaries and a hair above them', () => {
    expect(TICKS_PER_SEC).toBe(50);
    expect(stunSecs(5)).toBe('0.1s');
    expect(stunSecs(6)).toBe('0.2s');
    expect(stunSecs(25)).toBe('0.5s');
    expect(stunSecs(0.001)).toBe('0.1s');
    expect(stunSecs(500)).toBe('10.0s');
  });
  it('ceilSecs rounds partial seconds up and keeps whole ones', () => {
    expect(ceilSecs(0.5)).toBe(1);
    expect(ceilSecs(100)).toBe(2);
    expect(ceilSecs(101)).toBe(3);
    expect(ceilSecs(-0.5)).toBe(0);
  });
});
