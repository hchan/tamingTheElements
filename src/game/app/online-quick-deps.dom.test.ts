// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SIM_VERSION } from '@core/index';
import { OnlineClient } from '../net/ws/online-client';
import { browserDeps, safeStorage } from './online-quick-deps';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('safeStorage', () => {
  it('returns window.localStorage when readable', () => {
    expect(safeStorage()).toBe(window.localStorage);
  });

  it('returns undefined when the localStorage getter throws', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('denied'); });
    expect(safeStorage()).toBeUndefined();
  });
});

describe('browserDeps', () => {
  it('exposes the sim version and storage', () => {
    const d = browserDeps();
    expect(d.simVersion).toBe(SIM_VERSION);
    expect(d.storage).toBe(window.localStorage);
  });

  it('leaves storage undefined when localStorage throws', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('denied'); });
    expect(browserDeps().storage).toBeUndefined();
  });

  it('now is monotonic and wallNow is epoch milliseconds', () => {
    const d = browserDeps();
    const a = d.now();
    expect(d.now()).toBeGreaterThanOrEqual(a);
    vi.useFakeTimers();
    vi.setSystemTime(123456);
    expect(d.wallNow()).toBe(123456);
  });

  it('after fires once and its canceller stops it', () => {
    vi.useFakeTimers();
    const d = browserDeps();
    const fired = vi.fn();
    d.after(100, fired);
    const cancel = d.after(100, fired);
    cancel();
    vi.advanceTimersByTime(100);
    expect(fired).toHaveBeenCalledTimes(1);
  });

  it('asks the site, not the browser cache, which sim version it serves', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(new Response('{"sim":500}')));
    vi.stubGlobal('fetch', fetchSpy);
    await expect(browserDeps().deployedSim?.()).resolves.toBe(500);
    expect(fetchSpy).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}sim-version.json`, { cache: 'no-store' });
  });

  it('client() constructs an OnlineClient without network', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const ws = vi.fn();
    vi.stubGlobal('WebSocket', ws);
    const c = browserDeps().client();
    expect(c).toBeInstanceOf(OnlineClient);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(ws).not.toHaveBeenCalled();
  });
});
