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
  const shown: string[] = [];
  // The game screens read Enter and Space on the window: a press meant for a banner button must not also move a piece.
  const keepKeys = (button: HTMLButtonElement): void => {
    button.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
    });
  };
  /** The Reload button and the space after it, made when a notice first asks for one. */
  let reload: readonly [HTMLButtonElement, Text] | undefined;
  const addReload = (): void => {
    if (!reload) {
      const button = reloadButton(onReload, doc);
      button.removeAttribute('class'); // the banner's buttons are the plain small ones
      keepKeys(button);
      reload = [button, doc.createTextNode(' ')];
    }
    dismiss.before(...reload);
  };
  dismiss.addEventListener('click', () => {
    // A hidden button cannot keep focus; hand it to the screen heading instead of letting it fall to <body>.
    const hadFocus = doc.activeElement === dismiss;
    banner.hidden = true;
    shown.length = 0;
    text.textContent = '';
    for (const node of reload ?? []) node.remove();
    publishHeight(doc, banner);
    if (hadFocus) focusHeading(doc);
  });
  keepKeys(dismiss);
  banner.append(text, ' ', dismiss);
  doc.body.prepend(banner);
  const off = onNotice((message, withdrawn) => {
    const said = reloadAdvice(message);
    const at = shown.indexOf(said);
    if (withdrawn) {
      if (at < 0) return;
      shown.splice(at, 1);
    } else {
      if (at < 0) shown.push(said);
      if (asksReload(said)) addReload();
    }
    text.textContent = shown.join('\n');
    banner.hidden = shown.length === 0;
    publishHeight(doc, banner);
  });
  // The text rewraps when the window or the text size changes.
  const resized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => { publishHeight(doc, banner); });
  resized?.observe(banner);
  return () => {
    off();
    resized?.disconnect();
    banner.hidden = true;
    publishHeight(doc, banner);
    banner.remove();
  };
}
