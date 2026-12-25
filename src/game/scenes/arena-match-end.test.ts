import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SimEventKind, type SimEvent } from '../../core';
import { detectMatchEnd, scheduleMatchEnd } from './arena-match-end';
import { STAGE_FADE_MS } from './scene-wipe';

function setup(stageFade: boolean) {
  const onEnd = vi.fn();
  const fadeOut = vi.fn();
  const cleanups: (() => void)[] = [];
  scheduleMatchEnd({ setTimeout, clearTimeout, onEnd, fadeOut, stageFade, cleanups });
  return { onEnd, fadeOut, cleanups };
}

describe('scheduleMatchEnd', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('calls the timers unbound, as the browser requires (Illegal invocation otherwise)', () => {
    const strict = (real: typeof setTimeout) => function (this: unknown, fn: () => void, ms: number) {
      if (this !== undefined) throw new TypeError('Illegal invocation');
      return real(fn, ms);
    };
    const strictClear = function (this: unknown, h: ReturnType<typeof setTimeout>) {
      if (this !== undefined) throw new TypeError('Illegal invocation');
      clearTimeout(h);
    };
    const onEnd = vi.fn();
    const cleanups: (() => void)[] = [];
    expect(() => { scheduleMatchEnd({ setTimeout: strict(setTimeout), clearTimeout: strictClear, onEnd, fadeOut: vi.fn(), stageFade: true, cleanups }); }).not.toThrow();
    expect(() => { for (const c of cleanups) c(); }).not.toThrow();
  });

  it('keeps the match card up at least 1.5 s: fires onEnd once at 1600 ms, not 1599', () => {
    const { onEnd } = setup(false);
    vi.advanceTimersByTime(1599);
    expect(onEnd).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5000);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('fades out at 1600 - STAGE_FADE_MS only with stageFade', () => {
    const on = setup(true);
    const off = setup(false);
    vi.advanceTimersByTime(1600 - STAGE_FADE_MS - 1);
    expect(on.fadeOut).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(on.fadeOut).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2000);
    expect(off.fadeOut).not.toHaveBeenCalled();
  });

  it('pushed cleanups stop both timers', () => {
    const { onEnd, fadeOut, cleanups } = setup(true);
    expect(cleanups).toHaveLength(2);
    vi.advanceTimersByTime(500);
    for (const c of cleanups) c();
    vi.advanceTimersByTime(5000);
    expect(onEnd).not.toHaveBeenCalled();
    expect(fadeOut).not.toHaveBeenCalled();
  });
});

describe('detectMatchEnd', () => {
  const ended = { kind: SimEventKind.matchEnded } as unknown as SimEvent;
  it('is undefined while the match runs', () => {
    expect(detectMatchEnd([], undefined)).toBeUndefined();
    expect(detectMatchEnd([], { status: 'running' })).toBeUndefined();
  });
  it('returns the matchEnded event', () => {
    expect(detectMatchEnd([ended], undefined)?.over).toBe(ended);
  });
  it('treats an ended online session without matchEnded as timed out', () => {
    const r = detectMatchEnd([], { status: 'ended' });
    expect(r).toEqual({ over: undefined });
  });
});
