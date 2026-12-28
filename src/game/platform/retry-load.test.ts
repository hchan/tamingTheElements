// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RETRY_PAUSE_MS, retryLoad, STYLE_WAIT_MS } from './retry-load';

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

describe('a stylesheet that did not load', () => {
  /** New requests; happy-dom must not fetch, so the test answers each by hand. */
  const asked: HTMLLinkElement[] = [];
  const hold = (): void => {
    vi.spyOn(document.head, 'append').mockImplementation((...nodes) => { asked.push(...(nodes as HTMLLinkElement[])); });
  };
  /** happy-dom loads no stylesheets: a link that is connected gets the error event of a failed request. */
  const fail = (link: HTMLLinkElement | undefined): void => { if (link) document.head.appendChild(link); };
  /** A link as Vite's preload helper adds it, whose request then fails. */
  function drop(href: string, id = ''): void {
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = href;
    fail(link);
  }
  const loads = () => vi.fn<() => Promise<string>>().mockResolvedValue('ok');

  beforeEach(() => { asked.length = 0; });
  afterEach(() => { vi.restoreAllMocks(); document.head.replaceChildren(); });

  it('is asked for again before the next late load, which waits for it', async () => {
    drop('https://x/assets/screen-1.css');
    hold();
    const load = loads();
    const done = retryLoad(load);
    expect(asked.map((l) => [l.rel, l.href])).toEqual([['stylesheet', 'https://x/assets/screen-1.css']]);
    expect(document.head.querySelectorAll('link')).toHaveLength(0); // the dead link is gone
    expect(load).not.toHaveBeenCalled();
    asked[0]?.dispatchEvent(new Event('load'));
    await expect(done).resolves.toBe('ok');
    await retryLoad(load);
    expect(asked).toHaveLength(1);
  });

  it('that fails again does not stop the load, and is asked for once more the next time', async () => {
    drop('https://x/assets/screen-2.css');
    hold();
    const load = loads();
    const done = retryLoad(load);
    fail(asked[0]);
    await expect(done).resolves.toBe('ok');
    const again = retryLoad(load);
    expect(asked).toHaveLength(2);
    asked[1]?.dispatchEvent(new Event('load'));
    await expect(again).resolves.toBe('ok');
  });

  it('whose second request never answers holds the next late load up for a few seconds at most', async () => {
    vi.useFakeTimers();
    drop('https://x/assets/screen-3.css');
    hold();
    const load = loads();
    const done = retryLoad(load);
    await vi.advanceTimersByTimeAsync(STYLE_WAIT_MS - 1);
    expect(load).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(load).toHaveBeenCalledTimes(1);
    await expect(done).resolves.toBe('ok');
  });

  it('is left alone when it has its own id: its owner asks again', async () => {
    drop('https://x/assets/css/own.css', 'ownCss');
    hold();
    await retryLoad(loads());
    expect(asked).toHaveLength(0);
  });
});
