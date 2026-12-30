import { followConnection, reloadAdvice, reloadButton } from '../platform/reload-advice';

export { reloadButton };

/** A code file that did not load (a newer deploy removed it, or the connection dropped), as Chrome, Firefox, Safari and Vite word it. */
const MISSING_PART = /dynamically imported module|Importing a module script failed|Unable to preload CSS/i;

export const MISSING_PART_TEXT = 'Part of the game did not load. Reload the page to fix it.';

/** True when an error message means a part of the game is missing, which only a page reload can fix. */
export function isMissingPart(message: string): boolean {
  return MISSING_PART.test(message);
}

export function menuLink(href = '#main'): HTMLAnchorElement {
  const a = document.createElement('a');
  a.className = 'menuButton';
  a.href = href;
  a.textContent = 'Back to menu';
  return a;
}

/** Puts one alert page with a focused heading in place of the container content. */
function showPage(root: HTMLElement, title: string, message: string, actions: readonly HTMLElement[]): void {
  const box = document.createElement('div');
  box.setAttribute('role', 'alert');
  box.className = 'menuPage';
  const h = document.createElement('h1');
  h.className = 'heading';
  h.textContent = title;
  const p = document.createElement('p');
  p.textContent = reloadAdvice(message);
  followConnection(p, message);
  box.append(h, p, ...actions);
  root.replaceChildren(box);
  // The replace drops the focused element; focus the heading so keyboard players start here
  // (same as the router's focusHeading; boot must not import src/ui).
  h.tabIndex = -1;
  h.focus({ preventScroll: true });
}

/** Replaces the container content with a plain message and a way out; used when WebGL is unavailable. */
export function showWebglError(root: HTMLElement): void {
  showPage(
    root,
    'WebGL is required',
    'Taming the Elements needs WebGL with room for large pictures. Enable hardware acceleration or try a recent version of Chrome, Firefox, Edge or Safari.',
    [menuLink()],
  );
}

/**
 * Replaces the container content with an error and a way out. `action` is a link to a route
 * (default: back to the main menu) so a failed screen never leaves the player stuck. A missing code file is said in plain
 * words (not the browser's message with its file address) and offers a reload, as trying again cannot work. The browser's
 * own message, which names the file, is kept out of sight (console warning and `data-cause`) so a report can name it.
 */
export function showErrorScreen(root: HTMLElement, title: string, message: string, backHref = '#main', reload?: () => void): void {
  const missing = isMissingPart(message);
  showPage(root, title, missing ? MISSING_PART_TEXT : message, [...(missing ? [reloadButton(reload)] : []), menuLink(backHref)]);
  if (!missing) return;
  console.warn(`${title}: ${message}`);
  root.firstElementChild?.setAttribute('data-cause', message);
}

export const CRASH_TEXT = 'Something went wrong. Go back to the menu and try again.';

/**
 * The error screen for a caught exception: the browser's or a library's own message is never shown. Like a missing code
 * file's, it is kept in the console and `data-cause` for a report.
 */
export function showCrashScreen(root: HTMLElement, title: string, cause: unknown, backHref?: string): void {
  const raw = cause instanceof Error ? cause.message : String(cause);
  if (isMissingPart(raw)) {
    showErrorScreen(root, title, raw, backHref);
    return;
  }
  showErrorScreen(root, title, CRASH_TEXT, backHref);
  console.warn(`${title}: ${raw}`);
  root.firstElementChild?.setAttribute('data-cause', raw);
}

/** An error page for something that only a page reload can fix. */
export function showReloadScreen(root: HTMLElement, title: string, message: string): void {
  showPage(root, title, message, [reloadButton(), menuLink()]);
}
