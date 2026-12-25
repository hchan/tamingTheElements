import { DEFAULT_RESTING_SEC, type OnlineFailure } from './online-types';

/** Words for a person; never mentions a server address. Resting names the wait (default 1 h). */
export function friendlyMessage(f: OnlineFailure): string {
  switch (f.kind) {
    case 'not-configured': return 'Online play is not available in this build.';
    case 'network': return 'Could not reach the online service. Check your connection and try again.';
    case 'closed': return 'The online service closed the connection. Try again.';
    case 'unstable-link': return 'Your connection keeps dropping. Try a steadier connection, then try again.';
    case 'match-lost': return 'Reconnected, but the match could not be resumed. Try again to find a new one.';
    case 'update-needed': return 'Update needed, reload the page.';
    case 'bad-response': return 'The online service sent something unexpected. Try again in a minute.';
    case 'resting': {
      const sec = restingSec(f);
      return `The game is resting. Please look again in about ${sec >= 3600 ? `${String(Math.round(sec / 3600))} h` : `${String(Math.max(1, Math.round(sec / 60)))} min`}.`;
    }
    case 'server':
      if (f.status === 429) return RATE_LIMITED_TEXT;
      if (f.status === 403 && SERVER_WORDS[f.code] === undefined) return WRONG_ORIGIN_TEXT;
      return SERVER_WORDS[f.code] ?? 'The online service had a problem. Try again in a moment.';
  }
}

/** HTTP 429 from the online service (too many requests). */
const RATE_LIMITED_TEXT = 'Too many tries from your connection. Wait a minute and try again.';
/** HTTP 403 with no spec error code: the service refused the page the game was opened from (wrong Origin). */
const WRONG_ORIGIN_TEXT = 'The online service does not accept this page. Open the game from its official page and try again.';

const SERVER_WORDS: Readonly<Record<number, string>> = {
  4: 'The sign-in expired. Try again.',
  // The relay sends 5 for a player who is not idle and for a full queue alike.
  5: 'The queue is full, or you are already waiting or playing. Try again in a minute.',
  6: 'That room code was not found. Check it, or ask your friend for a new one.',
  7: 'That room already has two players.',
  8: 'The online service is full right now. Try again in a minute.',
  9: 'Too many tries. Wait a moment.',
  10: 'You and your friend run different versions. Reload the page.',
};

/** Seconds until the service may be asked again (the default hour when the server did not say). */
export function restingSec(f: { readonly retryAfterSec: number }): number {
  return f.retryAfterSec > 0 ? f.retryAfterSec : DEFAULT_RESTING_SEC;
}
