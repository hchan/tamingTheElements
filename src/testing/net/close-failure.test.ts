import { describe, expect, it } from 'vitest';
import { ABNORMAL_BASE_MS, reconnectDelayMs } from '../../game/net/ws/close-failure';
import { BACKOFF_MAX_MS, BACKOFF_MS } from '../../game/net/ws/online-client';

const d = (n: number, hint: number, streak: number): number => reconnectDelayMs(n, hint, streak, BACKOFF_MS, BACKOFF_MAX_MS);

describe('reconnectDelayMs', () => {
  it('keeps the plain ladder for a single drop and honours the server hint', () => {
    expect([0, 1, 2, 3, 9].map((n) => d(n, 0, 0))).toEqual([0, 1000, 2000, 4000, 4000]);
    expect(d(0, 0, 1)).toBe(0);
    expect(d(0, 7, 0)).toBe(7000);
  });
  it('repeated 1006 closes lengthen the wait exponentially, bounded by BACKOFF_MAX_MS', () => {
    const waits = [2, 3, 4, 5, 6].map((s) => d(0, 0, s));
    expect(waits[0]).toBe(ABNORMAL_BASE_MS);
    expect(waits).toEqual([2000, 4000, 8000, 16000, 30000]);
    expect(d(0, 0, 1000)).toBe(BACKOFF_MAX_MS);
    expect(d(0, 120, 3)).toBe(BACKOFF_MAX_MS);
  });
});
