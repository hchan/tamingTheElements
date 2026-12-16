import { describe, expect, it, vi } from 'vitest';
import { STAGE_CHOICES } from '../app/arcade-pick';
import { dailyChallenge } from '../app/daily-challenge';
import { dailyPick } from '../app/daily-pick';
import { ABNORMAL_BASE_MS, reconnectDelayMs } from './ws/close-failure';
import { lingerSession } from './linger';

describe('mutation probes: reconnectDelayMs', () => {
  const ladder = [0, 1000];
  it('starts the 1006 ladder at exactly ABNORMAL_BASE_MS and doubles per repeat', () => {
    expect(ABNORMAL_BASE_MS).toBe(2000);
    expect(reconnectDelayMs(0, 0, 2, ladder, 1e9)).toBe(2000);
    expect(reconnectDelayMs(0, 0, 3, ladder, 1e9)).toBe(4000);
  });
  it('caps the doubling exponent at 16', () => {
    expect(reconnectDelayMs(0, 0, 18, ladder, 1e12)).toBe(2000 * 2 ** 16);
    expect(reconnectDelayMs(0, 0, 40, ladder, 1e12)).toBe(2000 * 2 ** 16);
  });
});

describe('mutation probes: dailyPick stage', () => {
  it('takes the stage from the top seed bits, mod 4, not a narrower mask', () => {
    for (let d = 1; d <= 28; d++) {
      const date = `2026-12-${String(d).padStart(2, '0')}`;
      expect(dailyPick(date).stage).toBe(STAGE_CHOICES[(dailyChallenge(date).seed >>> 24) & 3]);
    }
  });
});

describe('mutation probes: lingerSession', () => {
  it('feeds the session the idle command 0 on every tick', () => {
    vi.useFakeTimers();
    const update = vi.fn();
    const stop = lingerSession({ update }, 1);
    vi.advanceTimersByTime(300);
    stop();
    vi.useRealTimers();
    expect(update).toHaveBeenCalledTimes(3);
    expect(update.mock.calls.every((c) => c.length === 1 && c[0] === 0)).toBe(true);
  });
});
