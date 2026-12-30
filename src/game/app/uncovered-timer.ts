import { readingTimer } from '../a11y/pause-dialog';
import { screenCovered } from '../platform/input/screen-cover';

/** How often a cover is looked for. */
const POLL_MS = 100;

/** `readingTimer` that also stands still under a covering notice: once the notice goes, the full `ms` starts again. Returns cancel. */
export function uncoveredTimer(fn: () => void, ms: number): () => void {
  let stop = (): void => undefined;
  let covered = true;
  let poll = 0;
  const check = (): void => {
    // The page may be gone already (a test's DOM torn down before the timer fires).
    if (typeof window === 'undefined') return;
    const now = screenCovered();
    if (now !== covered) {
      covered = now;
      stop();
      if (!now) {
        stop = readingTimer(() => {
          // Covered since the last poll: the next uncovered one starts the time again.
          if (screenCovered()) covered = true;
          else {
            window.clearTimeout(poll);
            fn();
          }
        }, ms);
      }
    }
    poll = window.setTimeout(check, POLL_MS);
  };
  check();
  return () => {
    window.clearTimeout(poll);
    stop();
  };
}
