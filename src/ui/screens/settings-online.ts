import { clearGuestToken } from '../../game/platform/guest-token-store';
import { announceLater, el, statusEl } from '../dom';
import { safeLocalStorage } from '../../game/platform/storage/local-save-store';

/** Settings button: forgets the stored online guest token (a random string, no personal data) on this device. */
export function onlineGuestControls(storage: Pick<Storage, 'removeItem'> | undefined = safeLocalStorage()): HTMLElement {
  const box = el('div', 'settingsGroup');
  const btn = el('button', 'menuButton', 'Forget online guest');
  btn.type = 'button';
  btn.id = 'forgetOnlineGuest';
  const note = statusEl('span');
  btn.addEventListener('click', () => {
    announceLater(note, clearGuestToken(storage) ? ' Online guest forgotten.' : ' Could not forget the online guest on this device.');
  });
  box.append(btn, note);
  return box;
}
