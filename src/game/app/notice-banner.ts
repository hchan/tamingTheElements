import { focusHeading } from '@ui/keyboard';
import { asksReload, reloadAdvice, reloadButton } from '../platform/reload-advice';
import { onNotice } from '../platform/storage/notices';

/**
 * The banner's height, published on the root element while it shows. The banner is in the page flow, so every screen sized to the
 * window takes this much off (02-menu-controls.css) and stays wholly inside it.
 */
const HEIGHT_VAR = '--notice-h';

function publishHeight(doc: Document, banner: HTMLElement): void {
  const style = doc.defaultView?.document.documentElement.style;
  if (!style) return;
  if (banner.hidden) style.removeProperty(HEIGHT_VAR);
  else style.setProperty(HEIGHT_VAR, `${String(Math.ceil(banner.getBoundingClientRect().height))}px`);
}

/**
 * Shows notices (recovered save, save changed in another tab, a part that did not load) in a dismissible status banner at the
 * top of the page, one line each; Dismiss clears them all. A notice that asks for a reload brings a Reload button. Returns a
 * function that stops listening.
 */
export function mountNoticeBanner(doc: Document = document, onReload?: () => void): () => void {
  const banner = doc.createElement('div');
  banner.id = 'storeNotice';
  banner.setAttribute('role', 'status');
  banner.hidden = true;
  const text = doc.createElement('span');
  const dismiss = doc.createElement('button');
  dismiss.type = 'button';
  dismiss.textContent = 'Dismiss';
  dismiss.setAttribute('aria-label', 'Dismiss notice');
  /** The words on show, keyed by the words as raised: what is shown differs while the browser is offline. */
  const shown = new Map<string, string>();
  // The game screens read Enter and Space on the window: a press meant for a banner button must not also move a piece.
  const keepKeys = (button: HTMLButtonElement): void => {
    button.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
    });
  };
  /** The Reload button and the space after it, made when a notice first asks for one. */
  let reload: readonly [HTMLButtonElement, Text] | undefined;
  let reloadShown = false;
  const addReload = (): void => {
    if (reloadShown) return; // moving a button takes the focus off it
    if (!reload) {
      const button = reloadButton(onReload, doc);
      button.removeAttribute('class'); // the banner's buttons are the plain small ones
      keepKeys(button);
      reload = [button, doc.createTextNode(' ')];
    }
    dismiss.before(...reload);
    reloadShown = true;
  };
  const dropReload = (): void => {
    if (!reloadShown) return;
    for (const node of reload ?? []) node.remove();
    reloadShown = false;
  };
  dismiss.addEventListener('click', () => {
    // A hidden button cannot keep focus; hand it to the screen heading instead of letting it fall to <body>.
    const hadFocus = doc.activeElement === dismiss;
    banner.hidden = true;
    shown.clear();
    text.textContent = '';
    dropReload();
    publishHeight(doc, banner);
    if (hadFocus) focusHeading(doc);
  });
  keepKeys(dismiss);
  banner.append(text, ' ', dismiss);
  doc.body.prepend(banner);
  const render = (): void => {
    const lines = [...shown.values()].join('\n');
    // Writing the same words again would have a screen reader say them again.
    if (text.textContent !== lines) text.textContent = lines;
    banner.hidden = shown.size === 0;
    publishHeight(doc, banner);
  };
  const off = onNotice((message, withdrawn) => {
    if (withdrawn) {
      if (!shown.delete(message)) return;
    } else shown.set(message, reloadAdvice(message));
    if ([...shown.keys()].some(asksReload)) addReload();
    else dropReload();
    render();
  });
  // The advice follows the connection: a notice must not go on saying what was true when it was raised.
  const reworded = (): void => {
    for (const message of shown.keys()) shown.set(message, reloadAdvice(message));
    render();
  };
  const win = doc.defaultView;
  win?.addEventListener('online', reworded);
  win?.addEventListener('offline', reworded);
  // The text rewraps when the window or the text size changes.
  const resized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => { publishHeight(doc, banner); });
  resized?.observe(banner);
  return () => {
    off();
    win?.removeEventListener('online', reworded);
    win?.removeEventListener('offline', reworded);
    resized?.disconnect();
    banner.hidden = true;
    publishHeight(doc, banner);
    banner.remove();
  };
}
