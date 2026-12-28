import type { OnlineDeps } from './online-types';

/**
 * How long one connection attempt may take, so a step that hangs (instead of failing) is given up. All limits are estimates, none
 * is measured on a real network.
 */

/** One HTTP request (/session, /ticket), body included. As long as the WELCOME wait, so a slow link still gets through. */
export const HTTP_TIMEOUT_MS = 10_000;
/**
 * A whole try (ticket, socket, WELCOME) while rejoining a match: about 8 round trips of 400 ms and a cold start of the server.
 * Two tries that hang in a row still end inside the relay's 10 s grace.
 */
export const MATCH_ATTEMPT_MS = 4000;
/** A try that would be cut shorter than this to make way for the last try counts as the last try and keeps its full limit. */
export const MIN_CUT_ATTEMPT_MS = 1000;
/** A cut try ends this long before the last try is due, so the wait before that one can be shortened to meet it. */
export const LAST_TRY_GAP_MS = 100;

/** The limit of a match rejoin try that starts `elapsedMs` after the drop, with the last try due at `lastTryAtMs`. */
export function matchAttemptMs(elapsedMs: number, lastTryAtMs: number): number {
  const room = lastTryAtMs - LAST_TRY_GAP_MS - elapsedMs;
  return room >= MIN_CUT_ATTEMPT_MS ? Math.min(MATCH_ATTEMPT_MS, room) : MATCH_ATTEMPT_MS;
}

/** A signal that aborts after `ms`, or when `outer` does; `done` drops the timer and the listener. */
export function deadline(after: OnlineDeps['after'], ms: number, outer?: AbortSignal): { readonly signal: AbortSignal; readonly done: () => void } {
  const c = new AbortController();
  const abort = (): void => { c.abort(); };
  const cancel = after(ms, abort);
  if (outer?.aborted === true) abort();
  else outer?.addEventListener('abort', abort);
  return { signal: c.signal, done: () => { cancel(); outer?.removeEventListener('abort', abort); } };
}

/** The value of `p`, or undefined once `signal` aborts: a value that arrives later is dropped. `p` must not reject. */
export function unlessAborted<T>(p: Promise<T>, signal: AbortSignal): Promise<T | undefined> {
  return new Promise((resolve) => {
    const giveUp = (): void => { resolve(undefined); };
    if (signal.aborted) giveUp();
    else signal.addEventListener('abort', giveUp);
    void p.then((v) => {
      signal.removeEventListener('abort', giveUp);
      resolve(v);
    });
  });
}
