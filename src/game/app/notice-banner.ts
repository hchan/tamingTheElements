import { focusHeading } from '@ui/keyboard';
import { onNotice } from '../platform/storage/notices';

/**
 * Shows storage notices (recovered save, save changed in another tab) in a dismissible status banner at the top of
 * the page. Returns a function that stops listening.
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
  dismiss.addEventListener('click', () => {
    // A hidden button cannot keep focus; hand it to the screen heading instead of letting it fall to <body>.
    const hadFocus = doc.activeElement === dismiss;
    banner.hidden = true;
    text.textContent = '';
    if (hadFocus) focusHeading(doc);
  });
  banner.append(text, ' ', dismiss);
  doc.body.prepend(banner);
  const off = onNotice((message) => {
    text.textContent = message;
    banner.hidden = false;
  });
  return () => {
    off();
    banner.remove();
  };
}
