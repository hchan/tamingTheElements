// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RETRY_PAUSE_MS, retryLoad } from './retry-load';

/** The words of a failed `import()` in Chrome, Firefox and Safari. */
const DROPPED = [
  'Failed to fetch dynamically imported module: https://x/assets/a-1.js',
  'error loading dynamically imported module: https://x/assets/a-1.js',
  'Importing a module script failed.',
];
const CHROME = 'Failed to fetch dynamically imported module: https://x/assets/a-1.js';

/** A load that fails with `error` the first time and gives 'ok' after that. */
const failsOnce = (error: unknown) => vi.fn<() => Promise<string>>().mockRejectedValueOnce(error).mockResolvedValue('ok');

describe('retryLoad', () => {
  let warn = vi.spyOn(console, 'warn');
  beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined); });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each(DROPPED)('tries again after the pause: %s', async (message) => {
    vi.useFakeTimers();
    const load = failsOnce(new TypeError(message));
    const done = retryLoad(load);
    await vi.advanceTimersByTimeAsync(RETRY_PAUSE_MS - 1);
    expect(load).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(done).resolves.toBe('ok');
    expect(warn).toHaveBeenCalledExactlyOnceWith(`A code file did not load, trying once more: ${message}`);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('gives the second failure to the caller and does not try a third time', async () => {
    vi.useFakeTimers();
    const second = new TypeError(CHROME);
    const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new TypeError(CHROME)).mockRejectedValue(second);
    const caught = retryLoad(load).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(RETRY_PAUSE_MS * 3);
    await expect(caught).resolves.toBe(second);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it.each([
    new Error('boom'),
    new TypeError('x is not a function'),
    new Error('Unable to preload CSS for https://x/assets/a-1.css'),
    'a string',
  ])('does not try again after %s', async (error) => {
    const load = failsOnce(error);
    await expect(retryLoad(load)).rejects.toBe(error);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not try again, or wait, while the browser says it is offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    vi.useFakeTimers();
    const error = new TypeError(CHROME);
    const load = failsOnce(error);
    await expect(retryLoad(load)).rejects.toBe(error);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
