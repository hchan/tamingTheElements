import { describe, expect, it } from 'vitest';
import { ABNORMAL_BASE_MS, ABNORMAL_CLOSE, closeFailure, lastTryWaitMs, reconnectDelayMs } from './close-failure';

describe('closeFailure', () => {
  it('maps 4003 to update-needed and 4011 to resting', () => {
    expect(closeFailure(4003)).toEqual({ kind: 'update-needed' });
    expect(closeFailure(4011)).toEqual({ kind: 'resting', retryAfterSec: 0 });
  });
  it('treats everything else, including undefined and 1006, as network', () => {
    for (const c of [undefined, 1000, ABNORMAL_CLOSE, 4004]) expect(closeFailure(c)).toEqual({ kind: 'network' });
  });
});

describe('reconnectDelayMs', () => {
  const ladder = [100, 500, 1000];
  it('walks the ladder and clamps to its last step', () => {
    expect(reconnectDelayMs(0, 0, 0, ladder, 60000)).toBe(100);
    expect(reconnectDelayMs(1, 0, 0, ladder, 60000)).toBe(500);
    expect(reconnectDelayMs(9, 0, 0, ladder, 60000)).toBe(1000);
  });
  it('uses the server hint when larger than the step', () => {
    expect(reconnectDelayMs(0, 3, 0, ladder, 60000)).toBe(3000);
    expect(reconnectDelayMs(2, 0.5, 0, ladder, 60000)).toBe(1000);
  });
  it('starts the 1006 exponential only at a streak of 2', () => {
    expect(reconnectDelayMs(0, 0, 1, ladder, 60000)).toBe(100);
    expect(reconnectDelayMs(0, 0, 2, ladder, 60000)).toBe(ABNORMAL_BASE_MS);
    expect(reconnectDelayMs(0, 0, 3, ladder, 60000)).toBe(ABNORMAL_BASE_MS * 2);
    expect(reconnectDelayMs(0, 0, 5, ladder, 60000)).toBe(ABNORMAL_BASE_MS * 8);
  });
  it('never exceeds maxMs, even for huge streaks or hints', () => {
    expect(reconnectDelayMs(0, 0, 100, ladder, 10000)).toBe(10000);
    expect(reconnectDelayMs(0, 999, 0, ladder, 5000)).toBe(5000);
  });
  it('falls back to 0 step with an empty ladder', () => {
    expect(reconnectDelayMs(0, 0, 0, [], 1000)).toBe(0);
  });
});

describe('lastTryWaitMs', () => {
  it('cuts a wait that would end after the last try so that it ends on it', () => {
    expect(lastTryWaitMs(4000, 7000, 9600, 0)).toBe(2600);
  });
  it('leaves a wait that ends in time, and every wait once the last try is past', () => {
    expect(lastTryWaitMs(2000, 3000, 9600, 0)).toBe(2000);
    expect(lastTryWaitMs(4000, 9600, 9600, 0)).toBe(4000);
    expect(lastTryWaitMs(4000, 12_000, 9600, 0)).toBe(4000);
  });
  it('never waits less than the floor (the server hint, the 1006 backoff)', () => {
    expect(lastTryWaitMs(4000, 7000, 9600, 2600)).toBe(2600);
    expect(lastTryWaitMs(4000, 7000, 9600, 2601)).toBe(4000);
    expect(lastTryWaitMs(12_000, 0, 9600, 12_000)).toBe(12_000);
  });
});
