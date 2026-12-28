/**
 * A code file the browser could not fetch, as Chrome, Firefox and Safari word it. A style file ("Unable to preload CSS") is
 * left out on purpose: Vite does not ask for a failed stylesheet again, so a second try would open the screen unstyled.
 */
const DROPPED_CODE = /dynamically imported module|Importing a module script failed/i;

/** Stylesheets whose request failed. The build's preload helper never asks for one again, so `retryLoad` does. */
const droppedStyles = new Set<string>();
let restyling: Promise<void> | undefined;

// A failed request does not bubble, so listen on the way down. A link with an id is `ensureCss`'s, which asks again itself.
(globalThis as Partial<Pick<Window, 'addEventListener'>>).addEventListener?.('error', (e) => {
  const t = e.target;
  if (typeof HTMLLinkElement !== 'undefined' && t instanceof HTMLLinkElement && t.rel === 'stylesheet' && !t.id) droppedStyles.add(t.href);
}, true);

/** The longest a late load waits for a stylesheet asked for again; a slower one still applies when it arrives. */
export const STYLE_WAIT_MS = 3000;

/** Asks for one stylesheet again; settles either way, or after `STYLE_WAIT_MS` (a second failure is noted again by the listener above). */
function askAgain(href: string): Promise<void> {
  for (const old of document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) if (old.href === href) old.remove();
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.crossOrigin = '';
  link.href = href;
  return new Promise((done) => {
    link.addEventListener('load', () => { done(); });
    link.addEventListener('error', () => { done(); });
    globalThis.setTimeout(done, STYLE_WAIT_MS);
    document.head.append(link);
  });
}

/** The pending second request for the dropped stylesheets, if there are any: what loads next needs them. */
function restyle(): Promise<void> | undefined {
  if (droppedStyles.size === 0) return restyling;
  const hrefs = [...droppedStyles];
  droppedStyles.clear();
  const batch = Promise.all([restyling, ...hrefs.map(askAgain)]).then(() => { if (restyling === batch) restyling = undefined; });
  restyling = batch;
  return batch;
}

/** The pause before the second try, so a connection that blinked has a moment. */
export const RETRY_PAUSE_MS = 300;

/**
 * Runs a dynamic `import()`, and once more when the browser could not fetch the file, so one dropped request shows the player
 * nothing. Everything else (code that throws while it runs, a second failure) reaches the caller as before. While the browser
 * says it is offline there is no second try, so the player is told at once. A browser that remembers a failed import answers
 * the second try with the same failure. A stylesheet that was dropped earlier is asked for again before `load` runs.
 */
export async function retryLoad<T>(load: () => Promise<T>): Promise<T> {
  const styles = restyle();
  if (styles) await styles;
  try {
    return await load();
  } catch (e) {
    if (!(e instanceof Error) || !DROPPED_CODE.test(e.message) || !navigator.onLine) throw e;
    console.warn(`A code file did not load, trying once more: ${e.message}`); // names the file for a report
    await new Promise<void>((resume) => { setTimeout(resume, RETRY_PAUSE_MS); });
    return load();
  }
}
