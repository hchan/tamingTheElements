import { afterEach, describe, expect, it, vi } from 'vitest';
import { CARD_WAIT_CAP_POLLS, CARD_WAIT_KEYS, IDLE_POLL_MS, anySnag, arenaBusy, bannerUp, isTouchFirst, whenIdle } from './first-run-hint';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const reg = (o: Record<string, unknown>): { get(key: string): unknown } => ({ get: (k) => o[k] });

describe('first-run-hint pure helpers', () => {
  it('isTouchFirst is false without a window and follows the coarse-pointer media query', () => {
    vi.stubGlobal('window', undefined);
    expect(isTouchFirst()).toBe(false);
    vi.stubGlobal('window', { matchMedia: (q: string) => ({ matches: q === '(pointer: coarse)' }) });
    expect(isTouchFirst()).toBe(true);
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    expect(isTouchFirst()).toBe(false);
  });

  it('isTouchFirst swallows a throwing matchMedia', () => {
    vi.stubGlobal('window', { matchMedia: () => { throw new Error('no'); } });
    expect(isTouchFirst()).toBe(false);
  });

  it('anySnag is false for an empty list and for an unknown hero', () => {
    expect(anySnag([])).toBe(false);
    expect(anySnag(['not-a-hero'])).toBe(false);
  });

  it('arenaBusy and bannerUp read the registry flags', () => {
    expect(arenaBusy(reg({ [CARD_WAIT_KEYS.cut]: true }))).toBe(true);
    expect(arenaBusy(reg({ [CARD_WAIT_KEYS.tagCall]: { w: 0 } }))).toBe(false);
    expect(arenaBusy(reg({ [CARD_WAIT_KEYS.tagCall]: { w: 3 } }))).toBe(true);
    expect(bannerUp(reg({ [CARD_WAIT_KEYS.banner]: true }))).toBe(true);
    expect(bannerUp(undefined)).toBe(false);
  });

  it('whenIdle calls go at once when not blocked and cancel is a no-op', () => {
    const go = vi.fn();
    whenIdle(() => false, go)();
    expect(go).toHaveBeenCalledTimes(1);
  });

  it('whenIdle polls until unblocked, and cancel stops it', () => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { setTimeout: globalThis.setTimeout.bind(globalThis), clearTimeout: globalThis.clearTimeout.bind(globalThis) });
    let blocked = true;
    const go = vi.fn();
    whenIdle(() => blocked, go);
    vi.advanceTimersByTime(IDLE_POLL_MS * 3);
    expect(go).not.toHaveBeenCalled();
    blocked = false;
    vi.advanceTimersByTime(IDLE_POLL_MS);
    expect(go).toHaveBeenCalledTimes(1);

    const go2 = vi.fn();
    whenIdle(() => true, go2)();
    vi.advanceTimersByTime(IDLE_POLL_MS * 5);
    expect(go2).not.toHaveBeenCalled();
  });

  it('whenIdle gives up waiting after the poll cap', () => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { setTimeout: globalThis.setTimeout.bind(globalThis), clearTimeout: globalThis.clearTimeout.bind(globalThis) });
    const go = vi.fn();
    whenIdle(() => true, go);
    vi.advanceTimersByTime(IDLE_POLL_MS * (CARD_WAIT_CAP_POLLS - 1));
    expect(go).not.toHaveBeenCalled();
    vi.advanceTimersByTime(IDLE_POLL_MS);
    expect(go).toHaveBeenCalledTimes(1);
  });
});
