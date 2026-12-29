import type { Page } from '@playwright/test';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { collectErrors, gotoReady } from '../e2e/parity/helpers';
import { ownFirstLoad } from '../e2e/support/transient-nav';

const URL_ = '/?manual=1&seed=7&ff=arcade#arcade';

/** What one load of the fake page loses. `late`: the file fails after `goto` has returned, as a lazy chunk does. */
interface Lost {
  errorText: string;
  type?: string;
  late?: boolean;
}

/** A page that loads one code file per `goto`; `drops[n]` loses it on the n-th real load (about:blank is not one). */
function fakePage(drops: (Lost | undefined)[], at = 'about:blank'): { page: Page; visits: string[] } {
  const listeners = new Map<string, Set<(arg: unknown) => void>>();
  const emit = (event: string, arg: unknown): void => {
    for (const listener of [...(listeners.get(event) ?? [])]) listener(arg);
  };
  const visits: string[] = [];
  let loads = 0;
  const page = {
    url: () => at,
    on: (event: string, listener: (arg: unknown) => void) => {
      const set = listeners.get(event) ?? new Set();
      listeners.set(event, set.add(listener));
    },
    off: (event: string, listener: (arg: unknown) => void) => {
      listeners.get(event)?.delete(listener);
    },
    goto: (url: string) => {
      visits.push(url);
      if (url === 'about:blank') return Promise.resolve(null);
      const lost = drops[loads++];
      const request = {
        url: () => 'http://localhost:1/assets/arcade-versus.js',
        resourceType: () => lost?.type ?? 'script',
        failure: () => (lost ? { errorText: lost.errorText } : null),
      };
      const settle = (): void => {
        if (!lost) {
          emit('requestfinished', request);
          return;
        }
        emit('requestfailed', request);
        emit('console', { type: () => 'error', text: () => `Failed to load resource: ${lost.errorText}` });
      };
      emit('request', request);
      if (lost?.late) {
        queueMicrotask(() => {
          queueMicrotask(settle);
        });
      }
      else settle();
      return Promise.resolve(null);
    },
    waitForFunction: () => Promise.resolve(),
  } as unknown as Page;
  return { page, visits };
}

describe('the first load of a spec (e2e-boots-survive-lost-file-1229)', () => {
  let warn: MockInstance;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    warn.mockRestore();
  });

  it('loads once more, through about:blank, when a code file was lost, and drops the lost load from the errors', async () => {
    const f = fakePage([{ errorText: 'net::ERR_CONNECTION_RESET' }]);
    const errors = collectErrors(f.page);
    await f.page.goto(URL_);
    expect(f.visits).toEqual([URL_, 'about:blank', URL_]);
    expect(errors).toEqual([]);
    expect(warn.mock.calls[0]?.[0]).toContain('net::ERR_CONNECTION_RESET /assets/arcade-versus.js');
  });
  it('waits for a code file still on its way when goto returns', async () => {
    const f = fakePage([{ errorText: 'net::ERR_NETWORK_CHANGED', late: true }]);
    collectErrors(f.page);
    await f.page.goto(URL_);
    expect(f.visits).toEqual([URL_, 'about:blank', URL_]);
  });
  it('is armed by gotoReady too', async () => {
    const f = fakePage([{ errorText: 'net::ERR_INTERNET_DISCONNECTED' }]);
    await gotoReady(f.page, URL_);
    expect(f.visits).toEqual([URL_, 'about:blank', URL_]);
  });
  it('fails at once, naming the file, for another kind of failure', async () => {
    const f = fakePage([{ errorText: 'net::ERR_ABORTED' }]);
    collectErrors(f.page);
    await expect(f.page.goto(URL_)).rejects.toThrow('requests that failed: net::ERR_ABORTED /assets/arcade-versus.js');
    expect(f.visits).toEqual([URL_]);
  });
  it('loads once more only once', async () => {
    const lost = { errorText: 'net::ERR_NETWORK_CHANGED' };
    const f = fakePage([lost, lost, lost]);
    collectErrors(f.page);
    await expect(f.page.goto(URL_)).rejects.toThrow('requests that failed: net::ERR_NETWORK_CHANGED /assets/arcade-versus.js');
    expect(f.visits).toEqual([URL_, 'about:blank', URL_]);
  });
  it('leaves a later load alone, even after about:blank, and keeps its errors', async () => {
    const f = fakePage([undefined, { errorText: 'net::ERR_CONNECTION_RESET' }]);
    const errors = collectErrors(f.page);
    await f.page.goto(URL_);
    await f.page.goto('about:blank');
    await f.page.goto(URL_);
    expect(f.visits).toEqual([URL_, 'about:blank', URL_]);
    expect(errors).toEqual(['Failed to load resource: net::ERR_CONNECTION_RESET']);
  });
  it('does not count about:blank as the first load', async () => {
    const f = fakePage([{ errorText: 'net::ERR_CONNECTION_RESET' }]);
    collectErrors(f.page);
    await f.page.goto('about:blank');
    await f.page.goto(URL_);
    expect(f.visits).toEqual(['about:blank', URL_, 'about:blank', URL_]);
  });
  it('does nothing for a page that is already loaded, a lost picture, or a page with its own retry', async () => {
    const loaded = fakePage([{ errorText: 'net::ERR_CONNECTION_RESET' }], 'http://localhost:1/#arcade');
    collectErrors(loaded.page);
    await loaded.page.goto(URL_);
    const picture = fakePage([{ errorText: 'net::ERR_CONNECTION_RESET', type: 'image' }]);
    collectErrors(picture.page);
    await picture.page.goto(URL_);
    const own = fakePage([{ errorText: 'net::ERR_CONNECTION_RESET' }]);
    ownFirstLoad(own.page);
    collectErrors(own.page);
    await own.page.goto(URL_);
    for (const f of [loaded, picture, own]) expect(f.visits).toEqual([URL_]);
  });
});
