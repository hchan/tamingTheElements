import type { Page, Request } from '@playwright/test';

/** Chromium network errors caused by a host network change or a dropped connection, not by the app. One retry is safe. */
const TRANSIENT = ['net::ERR_NETWORK_CHANGED', 'net::ERR_CONNECTION_RESET', 'net::ERR_INTERNET_DISCONNECTED'] as const;

/** True when a navigation error message is a one-off transient network error (nightly 1a28efb: picker-bar ERR_NETWORK_CHANGED). */
export function isTransientNavError(message: string): boolean {
  return TRANSIENT.some((code) => message.includes(code));
}

/** Runs `nav`; on a transient network error runs it once more. Any other error, or a second failure, propagates. */
export async function withNavRetry<T>(nav: () => Promise<T>): Promise<T> {
  try {
    return await nav();
  } catch (e) {
    if (e instanceof Error && isTransientNavError(e.message)) return nav();
    throw e;
  }
}

interface FailedRequest {
  url(): string;
  failure(): { errorText: string } | null;
}

/** The part of a Playwright `Page` that reports failed requests. */
export interface FailingRequests {
  on(event: 'requestfailed', listener: (request: FailedRequest) => void): unknown;
  off(event: 'requestfailed', listener: (request: FailedRequest) => void): unknown;
}

/**
 * Runs `load`: a page load up to the thing the test needs. A host network change also aborts the code files a page asks for after
 * `goto` has returned, and the game then shows its load-failure page, which `withNavRetry` never sees. So when `load` fails and a
 * request made meanwhile failed with a transient error, it runs once more. Any other failure, or a second one, propagates and
 * names the requests that failed.
 */
export async function withLoadRetry<T>(page: FailingRequests, load: () => Promise<T>): Promise<T> {
  const failed: string[] = [];
  const note = (request: FailedRequest): void => {
    failed.push(`${request.failure()?.errorText ?? 'unknown error'} ${new URL(request.url()).pathname}`);
  };
  page.on('requestfailed', note);
  try {
    try {
      return await load();
    } catch (e) {
      if (!failed.some(isTransientNavError) && !(e instanceof Error && isTransientNavError(e.message))) throw e;
      console.warn(`The page load lost a request to the network, loading once more: ${failed.join(', ')}`);
      failed.length = 0;
      return await load();
    }
  } catch (e) {
    if (failed.length === 0) throw e;
    throw new Error(`${e instanceof Error ? e.message : String(e)}\n  requests that failed: ${failed.join(', ')}`, { cause: e });
  } finally {
    page.off('requestfailed', note);
  }
}

/** Code files: without one the page cannot work. */
const CODE_TYPES: readonly string[] = ['document', 'script', 'stylesheet'];
/** The longest a first load is watched, after `goto` returns, for code files still on their way; then the test carries on. */
export const CODE_WAIT_MS = 10_000;

/** One `goto` and the code files it asks for; throws if one did not arrive. A lazy chunk can still be on its way at `load`. */
async function loadWatched<T>(page: Page, goto: () => Promise<T>): Promise<T> {
  const coming = new Set<Request>();
  const lost: Request[] = [];
  let allIn: (() => void) | undefined;
  const started = (request: Request): void => {
    if (CODE_TYPES.includes(request.resourceType())) coming.add(request);
  };
  const ended = (request: Request): void => {
    if (coming.delete(request) && coming.size === 0) allIn?.();
  };
  const failed = (request: Request): void => {
    if (CODE_TYPES.includes(request.resourceType())) lost.push(request);
    ended(request);
  };
  page.on('request', started);
  page.on('requestfinished', ended);
  page.on('requestfailed', failed);
  try {
    const response = await goto();
    if (coming.size > 0) {
      await new Promise<void>((resolve) => {
        const cap = setTimeout(() => {
          console.warn(`Code files of the first load are still not in: ${[...coming].map((r) => new URL(r.url()).pathname).join(', ')}`);
          resolve();
        }, CODE_WAIT_MS);
        allIn = () => {
          clearTimeout(cap);
          resolve();
        };
      });
    }
    if (lost.length > 0) throw new Error('page.goto: a code file of the page did not load');
    return response;
  } finally {
    page.off('request', started);
    page.off('requestfinished', ended);
    page.off('requestfailed', failed);
  }
}

interface FirstLoad {
  spent: boolean;
  readonly discards: (() => void)[];
}

const firstLoads = new WeakMap<object, FirstLoad>();

export interface FirstLoadOptions {
  /** Called before the second load: forget what the thrown-away load reported. */
  discard?: () => void;
  /** `goto` for every load after the first; the page's own by default. */
  later?: Page['goto'];
}

/**
 * Makes the first `goto` of a fresh page load once more when a code file was lost to a transient network error
 * (`withLoadRetry`). Only a page still on about:blank is armed, so no game state can be lost by the reload. Later loads are
 * not touched. Safe to call again on the same page.
 */
export function retryFirstLoad(page: Page, { discard, later }: FirstLoadOptions = {}): void {
  const known = firstLoads.get(page);
  if (known) {
    if (discard) known.discards.push(discard);
    return;
  }
  if (page.url() !== 'about:blank') return;
  const state: FirstLoad = { spent: false, discards: discard ? [discard] : [] };
  firstLoads.set(page, state);
  const goto = page.goto.bind(page);
  const next = later ?? goto;
  page.goto = (url, options) => {
    if (state.spent || url === 'about:blank') return next(url, options);
    state.spent = true;
    let loads = 0;
    return withLoadRetry(page, async () => {
      if (++loads > 1) {
        await goto('about:blank'); // the same URL with a hash would not load again
        for (const forget of state.discards) forget();
      }
      return loadWatched(page, () => goto(url, options));
    });
  };
}

/** For a page that must not be loaded again: a helper with its own retry (`openArenaDemo`), or a second page within one test. */
export function ownFirstLoad(page: object): void {
  const state = firstLoads.get(page);
  if (state) state.spent = true;
  else firstLoads.set(page, { spent: true, discards: [] });
}
