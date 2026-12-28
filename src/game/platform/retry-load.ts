/**
 * A code file the browser could not fetch, as Chrome, Firefox and Safari word it. A style file ("Unable to preload CSS") is
 * left out on purpose: Vite does not ask for a failed stylesheet again, so a second try would open the screen unstyled.
 */
const DROPPED_CODE = /dynamically imported module|Importing a module script failed/i;

/** The pause before the second try, so a connection that blinked has a moment. */
export const RETRY_PAUSE_MS = 300;

/**
 * Runs a dynamic `import()`, and once more when the browser could not fetch the file, so one dropped request shows the player
 * nothing. Everything else (code that throws while it runs, a second failure) reaches the caller as before. While the browser
 * says it is offline there is no second try, so the player is told at once. A browser that remembers a failed import answers
 * the second try with the same failure.
 */
export async function retryLoad<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (e) {
    if (!(e instanceof Error) || !DROPPED_CODE.test(e.message) || !navigator.onLine) throw e;
    console.warn(`A code file did not load, trying once more: ${e.message}`); // names the file for a report
    await new Promise<void>((resume) => { setTimeout(resume, RETRY_PAUSE_MS); });
    return load();
  }
}
