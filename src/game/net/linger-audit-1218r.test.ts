import { afterEach, describe, expect, it, vi } from 'vitest';
import { LINGER_MIN_MS, LINGER_TICK_MS, lingerIntervalMs, lingerSession } from './linger';

afterEach(() => { vi.useRealTimers(); });

describe('linger audit', () => {
  it('interval is the max of the floor and batchEvery ticks', () => {
    expect(LINGER_TICK_MS).toBe(20);
    expect(LINGER_MIN_MS).toBe(100);
    expect(lingerIntervalMs()).toBe(100);
    expect(lingerIntervalMs(5)).toBe(100);
    expect(lingerIntervalMs(6)).toBe(120);
    expect(lingerIntervalMs(10)).toBe(200);
    expect(lingerIntervalMs(NaN)).toBe(100);
    expect(lingerIntervalMs(Infinity)).toBe(100);
    expect(lingerIntervalMs(-Infinity)).toBe(100);
  });
  it('updates with command 0 on each interval and stops on the returned function', () => {
    vi.useFakeTimers();
    const update = vi.fn();
    const stop = lingerSession({ update }, 6);
    vi.advanceTimersByTime(119);
    expect(update).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(0);
    vi.advanceTimersByTime(240);
    expect(update).toHaveBeenCalledTimes(3);
    stop();
    vi.advanceTimersByTime(1000);
    expect(update).toHaveBeenCalledTimes(3);
  });
});
