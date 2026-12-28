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
      if (!failed.some(isTransientNavError)) throw e;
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
