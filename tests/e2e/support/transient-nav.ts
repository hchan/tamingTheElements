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
