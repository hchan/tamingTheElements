/** What to tell a player whom only a page reload can help, and the button that does it (menus and game both). */
export const OFFLINE_ADVICE = 'Your connection is down. Reload the page when it is back.';

/** The reload sentence of a notice: "Reload the page.", "Reload the page to fix it." and the like. */
const ADVICE = /Reload the page[^.]*\./g;

export function asksReload(message: string): boolean {
  return message.includes('Reload the page');
}

/** While the browser says it is offline a reload cannot work, so the advice names the connection first. */
export function reloadAdvice(message: string): string {
  return navigator.onLine ? message : message.replace(ADVICE, OFFLINE_ADVICE);
}

/**
 * Keeps reload advice that stays on a page true: `node` is worded again when the browser goes offline or comes back. A node
 * that has left the page is let go at the next such change.
 */
export function followConnection(node: HTMLElement, message: string): void {
  if (!asksReload(message)) return;
  const win = node.ownerDocument.defaultView;
  const reword = (): void => {
    if (node.isConnected) node.textContent = reloadAdvice(message);
    else for (const type of ['online', 'offline']) win?.removeEventListener(type, reword);
  };
  for (const type of ['online', 'offline']) win?.addEventListener(type, reword);
}

/** Sent on `window` just before the game reloads the page, so a screen can carry over what a reload would lose. */
export const BEFORE_RELOAD_EVENT = 'tte:before-reload';

/** The game's own page reload: screens are told first. */
export function reloadPage(reload: () => void = () => { window.location.reload(); }): void {
  window.dispatchEvent(new Event(BEFORE_RELOAD_EVENT));
  reload();
}

export function reloadButton(reload?: () => void, doc: Document = document): HTMLButtonElement {
  const b = doc.createElement('button');
  b.type = 'button';
  b.className = 'menuButton';
  b.textContent = 'Reload page';
  b.addEventListener('click', () => { reloadPage(reload); });
  return b;
}
