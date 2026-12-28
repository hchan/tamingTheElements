import { describe, expect, it, vi } from 'vitest';
import { isTransientNavError, withLoadRetry, withNavRetry, type FailingRequests } from '../e2e/support/transient-nav';

describe('isTransientNavError', () => {
  it('matches the three transient chromium network errors', () => {
    expect(isTransientNavError('page.goto: net::ERR_NETWORK_CHANGED at http://x/')).toBe(true);
    expect(isTransientNavError('page.goto: net::ERR_CONNECTION_RESET at http://x/')).toBe(true);
    expect(isTransientNavError('page.goto: net::ERR_INTERNET_DISCONNECTED at http://x/')).toBe(true);
  });
  it('rejects everything else', () => {
    expect(isTransientNavError('page.goto: net::ERR_CONNECTION_REFUSED at http://x/')).toBe(false);
    expect(isTransientNavError('page.goto: Timeout 30000ms exceeded.')).toBe(false);
    expect(isTransientNavError('')).toBe(false);
  });
});

describe('withNavRetry', () => {
  it('retries once on a transient error', async () => {
    let calls = 0;
    const r = await withNavRetry(() => {
      calls += 1;
      return calls === 1 ? Promise.reject(new Error('net::ERR_NETWORK_CHANGED')) : Promise.resolve('ok');
    });
    expect(r).toBe('ok');
    expect(calls).toBe(2);
  });
  it('does not retry other errors and retries only once', async () => {
    let calls = 0;
    await expect(withNavRetry(() => { calls += 1; return Promise.reject(new Error('Timeout')); })).rejects.toThrow('Timeout');
    expect(calls).toBe(1);
    calls = 0;
    await expect(withNavRetry(() => { calls += 1; return Promise.reject(new Error('net::ERR_CONNECTION_RESET')); })).rejects.toThrow('RESET');
    expect(calls).toBe(2);
  });
});

type Listener = Parameters<FailingRequests['on']>[1];

/** A page that only reports failed requests; `drop` is one request failing with `errorText`. */
function fakePage(): FailingRequests & { drop: (errorText: string) => void; listeners: Set<Listener> } {
  const listeners = new Set<Listener>();
  return {
    listeners,
    on: (_event, listener) => listeners.add(listener),
    off: (_event, listener) => listeners.delete(listener),
    drop: (errorText) => {
      for (const l of listeners) l({ url: () => 'http://localhost:1/assets/key-map.js', failure: () => ({ errorText }) });
    },
  };
}

/** Attempt i fails after dropping a request with `drops[i]` (`null`: fails with none lost); past the list it succeeds. */
function failingLoad(page: ReturnType<typeof fakePage>, drops: readonly (string | null)[]): { load: () => Promise<string>; calls: () => number } {
  let calls = 0;
  return {
    calls: () => calls,
    load: () => {
      const drop = drops[calls];
      calls += 1;
      if (drop === undefined) return Promise.resolve('up');
      if (drop !== null) page.drop(drop);
      return Promise.reject(new Error('the game showed its error page'));
    },
  };
}

describe('withLoadRetry (a request lost after goto returned: arena-smoke on f14bd4e)', () => {
  it('loads once more when a request of the load was lost to a network change, and says so', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const page = fakePage();
    const l = failingLoad(page, ['net::ERR_NETWORK_CHANGED']);
    await expect(withLoadRetry(page, l.load)).resolves.toBe('up');
    expect(l.calls()).toBe(2);
    expect(warn.mock.calls[0]?.[0]).toContain('net::ERR_NETWORK_CHANGED /assets/key-map.js');
    expect(page.listeners.size).toBe(0);
    warn.mockRestore();
  });
  it('does not load again when no request was lost, or one was lost for another reason', async () => {
    const page = fakePage();
    const quiet = failingLoad(page, [null]);
    await expect(withLoadRetry(page, quiet.load)).rejects.toThrow(/^the game showed its error page$/);
    expect(quiet.calls()).toBe(1);
    const refused = failingLoad(page, ['net::ERR_CONNECTION_REFUSED']);
    await expect(withLoadRetry(page, refused.load)).rejects.toThrow('requests that failed: net::ERR_CONNECTION_REFUSED /assets/key-map.js');
    expect(refused.calls()).toBe(1);
    expect(page.listeners.size).toBe(0);
  });
  it('loads at most twice and reports the second failure', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const page = fakePage();
    const l = failingLoad(page, ['net::ERR_NETWORK_CHANGED', 'net::ERR_CONNECTION_RESET', 'net::ERR_NETWORK_CHANGED']);
    await expect(withLoadRetry(page, l.load)).rejects.toThrow('requests that failed: net::ERR_CONNECTION_RESET /assets/key-map.js');
    expect(l.calls()).toBe(2);
    warn.mockRestore();
  });
});
