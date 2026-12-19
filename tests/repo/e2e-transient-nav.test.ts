import { describe, expect, it } from 'vitest';
import { isTransientNavError, withNavRetry } from '../e2e/support/transient-nav';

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
