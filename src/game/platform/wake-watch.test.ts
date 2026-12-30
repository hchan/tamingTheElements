import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onWake, SLEPT_MS } from './wake-watch';

const offs: (() => void)[] = [];
const watch = (): ReturnType<typeof vi.fn<() => void>> => {
  const woke = vi.fn<() => void>();
  offs.push(onWake(woke));
  return woke;
};
/** The wall clock jumps while no timer runs, as with a closed lid; then the next look comes. */
const sleep = (ms: number): void => {
  vi.setSystemTime(Date.now() + ms);
  vi.advanceTimersToNextTimer();
};

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  for (const off of offs.splice(0)) off();
  vi.useRealTimers();
});

describe('onWake', () => {
  it('says nothing while the page runs, however long', () => {
    const woke = watch();
    vi.advanceTimersByTime(10 * SLEPT_MS);
    expect(woke).not.toHaveBeenCalled();
  });

  it('calls once per sleep, on the first look after it, and again for the next one', () => {
    const woke = watch();
    sleep(3_600_000);
    expect(woke).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5000);
    expect(woke).toHaveBeenCalledTimes(1);
    sleep(SLEPT_MS);
    expect(woke).toHaveBeenCalledTimes(2);
  });

  it('takes a short stall for no sleep', () => {
    const woke = watch();
    sleep(SLEPT_MS - 1000);
    expect(woke).not.toHaveBeenCalled();
  });

  it('is not woken by a clock set back, and measures from the new time afterwards', () => {
    const woke = watch();
    sleep(-3_600_000);
    vi.advanceTimersByTime(5000);
    expect(woke).not.toHaveBeenCalled();
    sleep(SLEPT_MS);
    expect(woke).toHaveBeenCalledTimes(1);
  });

  it('stops looking when told to, leaving other watchers on', () => {
    const gone = watch();
    const kept = watch();
    offs[0]?.();
    sleep(SLEPT_MS);
    vi.advanceTimersByTime(1000);
    expect(gone).not.toHaveBeenCalled();
    expect(kept).toHaveBeenCalledTimes(1);
  });
});
