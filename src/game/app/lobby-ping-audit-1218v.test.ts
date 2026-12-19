import { describe, expect, it } from 'vitest';
import { PING_FAIR_MAX, PING_HINT_UNIT_MS, PING_NEAR_MAX, pingBucket, pingHintFromRtt } from './lobby-ping';

describe('lobby-ping audit', () => {
  it('pins the constants', () => {
    expect([PING_HINT_UNIT_MS, PING_NEAR_MAX, PING_FAIR_MAX]).toEqual([10, 6, 15]);
  });
  it('rounds the rtt up to units and clamps 1..255', () => {
    expect(pingHintFromRtt(1)).toBe(1);
    expect(pingHintFromRtt(10)).toBe(1);
    expect(pingHintFromRtt(11)).toBe(2);
    expect(pingHintFromRtt(2550)).toBe(255);
    expect(pingHintFromRtt(2551)).toBe(255);
    expect(pingHintFromRtt(99999)).toBe(255);
    expect(pingHintFromRtt(0.5)).toBe(1);
  });
  it('is 0 for unknown, zero, negative and NaN', () => {
    for (const v of [undefined, 0, -5, Number.NaN]) expect(pingHintFromRtt(v)).toBe(0);
  });
  it('buckets at the exact edges', () => {
    expect(pingBucket(0)).toBe('');
    expect(pingBucket(1)).toBe('Near');
    expect(pingBucket(6)).toBe('Near');
    expect(pingBucket(7)).toBe('Fair');
    expect(pingBucket(15)).toBe('Fair');
    expect(pingBucket(16)).toBe('Far');
    expect(pingBucket(255)).toBe('Far');
    expect(pingBucket(Number.NaN)).toBe('');
    expect(pingBucket(-1)).toBe('');
  });
});
