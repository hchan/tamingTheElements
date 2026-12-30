import { isMissingPart, MISSING_PART_TEXT } from '../boot/error-screen';
import { reloadAdvice } from '../platform/reload-advice';

/**
 * Says a line that asks for a reload and, while the caption still shows it, says it again in new words when the connection
 * drops or returns: the advice must not go on saying what was true when it was chosen. Returns the function that stops it.
 */
export function sayReloadLine(message: string, say: (line: string) => void, caption: () => string | undefined): () => void {
  let shown = reloadAdvice(message);
  say(shown);
  const reworded = (): void => {
    const next = reloadAdvice(message);
    if (next === shown || caption() !== shown) return;
    shown = next;
    say(shown);
  };
  window.addEventListener('online', reworded);
  window.addEventListener('offline', reworded);
  return () => {
    window.removeEventListener('online', reworded);
    window.removeEventListener('offline', reworded);
  };
}

/** The scene's event emitter, as far as a failure line needs it. */
interface LineEvents {
  emit(event: 'board-line', line: string): unknown;
  once(event: 'shutdown', fn: () => void): unknown;
}

const ends = new WeakMap<LineEvents, () => void>();

/** Says why a contest failed on the Board: `again`, or reload advice (kept current) when a part of the game did not load. */
export function sayBoardFailure(events: LineEvents, error: unknown, again: string, caption: () => string | undefined): void {
  ends.get(events)?.();
  const say = (line: string): void => { events.emit('board-line', line); };
  if (!isMissingPart(error instanceof Error ? error.message : String(error))) { say(again); return; }
  const end = sayReloadLine(MISSING_PART_TEXT, say, caption);
  ends.set(events, end);
  events.once('shutdown', end);
}
