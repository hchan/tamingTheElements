import { backLink, el } from '../dom';
import { focusHeading } from '../keyboard';

/** A code file already fetched arrives well inside this; past it the player is waiting on the network. */
export const LOADING_PAGE_DELAY_MS = 400;

/**
 * For a page whose code is still downloading: after a short wait it says so, with a Back link, and Escape goes back from the
 * start (the screen that owns Escape is not there yet). The returned function takes all of it away again.
 */
export function loadingPage(container: HTMLElement, back: string): () => void {
  let page: HTMLElement | undefined;
  const onKey = (e: KeyboardEvent): void => {
    // On window, after the menu keys: on a route they own they have already gone back.
    if (e.key !== 'Escape' || e.defaultPrevented || e.repeat) return;
    e.preventDefault();
    window.location.hash = back;
  };
  const timer = setTimeout(() => {
    page = el('div', 'menuPage');
    page.append(el('h1', 'heading', 'Loading...'), backLink(back, 'menuButton'));
    container.append(page);
    const a = document.activeElement;
    if (a === null || a === document.body) focusHeading(page);
  }, LOADING_PAGE_DELAY_MS);
  window.addEventListener('keydown', onKey);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('keydown', onKey);
    page?.remove();
    page = undefined;
  };
}
