import { describe, expect, it } from 'vitest';
import { PING_FAIR_MAX, PING_HINT_UNIT_MS, PING_NEAR_MAX, pingBucket, pingHintFromRtt } from './lobby-ping';

describe('pingHintFromRtt', () => {
  it('gives 0 for unknown or invalid rtt', () => {
    expect(pingHintFromRtt(undefined)).toBe(0);
    expect(pingHintFromRtt(0)).toBe(0);
    expect(pingHintFromRtt(-5)).toBe(0);
    expect(pingHintFromRtt(Number.NaN)).toBe(0);
  });
  it('ceils to units of PING_HINT_UNIT_MS', () => {
    expect(pingHintFromRtt(1)).toBe(1);
    expect(pingHintFromRtt(PING_HINT_UNIT_MS)).toBe(1);
    expect(pingHintFromRtt(PING_HINT_UNIT_MS + 1)).toBe(2);
    expect(pingHintFromRtt(95)).toBe(10);
  });
  it('clamps to 1..255', () => {
    expect(pingHintFromRtt(0.001)).toBe(1);
    expect(pingHintFromRtt(2550)).toBe(255);
    expect(pingHintFromRtt(2551)).toBe(255);
    expect(pingHintFromRtt(1e9)).toBe(255);
    expect(pingHintFromRtt(Infinity)).toBe(255);
  });
});

describe('pingBucket', () => {
  it('is empty for unknown', () => {
    expect(pingBucket(0)).toBe('');
  });
  it('is empty for corrupt or negative hints', () => {
    expect(pingBucket(Number.NaN)).toBe('');
    expect(pingBucket(-5)).toBe('');
  });
  it('switches at the boundaries', () => {
    expect(pingBucket(1)).toBe('Near');
    expect(pingBucket(PING_NEAR_MAX)).toBe('Near');
    expect(pingBucket(PING_NEAR_MAX + 1)).toBe('Fair');
    expect(pingBucket(PING_FAIR_MAX)).toBe('Fair');
    expect(pingBucket(PING_FAIR_MAX + 1)).toBe('Far');
    expect(pingBucket(255)).toBe('Far');
  });
});
