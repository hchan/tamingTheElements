import { focusHeading } from '@ui/keyboard';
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
 * Shows storage notices (recovered save, save changed in another tab) in a dismissible status banner at the top of
 * the page, one line each; Dismiss clears them all. Returns a function that stops listening.
 */
export function mountNoticeBanner(doc: Document = document): () => void {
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
  dismiss.addEventListener('click', () => {
    // A hidden button cannot keep focus; hand it to the screen heading instead of letting it fall to <body>.
    const hadFocus = doc.activeElement === dismiss;
    banner.hidden = true;
    shown.length = 0;
    text.textContent = '';
    publishHeight(doc, banner);
    if (hadFocus) focusHeading(doc);
  });
  // The game screens read Enter and Space on the window: a press meant for Dismiss must not also move a piece.
  dismiss.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
  });
  banner.append(text, ' ', dismiss);
  doc.body.prepend(banner);
  const off = onNotice((message) => {
    if (!shown.includes(message)) shown.push(message);
    text.textContent = shown.join('\n');
    banner.hidden = false;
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
