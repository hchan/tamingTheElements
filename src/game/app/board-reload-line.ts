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
