/** An open page of the save is drawn again when another tab writes it. */
import { watchStoredKey } from '../../game/platform/storage/watch-stored-key';
import { SAVE_KEY } from '../../game/platform/storage/save-store';

/** Reads the save again on each write by another tab; only the newest read is shown. Returns the remover. */
export function followSave<T>(read: () => Promise<T>, show: (value: T) => void): () => void {
  let newest = 0;
  return watchStoredKey(SAVE_KEY, () => {
    const mine = ++newest;
    void read().then(
      (value) => {
        if (mine === newest) show(value);
      },
      () => undefined, // unreadable now: the page keeps what it has
    );
  });
}

/** Runs `redraw`, then puts the keyboard back on the control it was on (the Back link, when that control has gone). */
export function focusAgain(page: HTMLElement, redraw: () => void): void {
  const held = document.activeElement;
  const inside = held instanceof HTMLElement && page.contains(held) && held.tagName !== 'H1';
  const id = inside ? held.id : '';
  redraw();
  if (!inside) return;
  const again = (id === '' ? null : document.getElementById(id)) ?? page.querySelector<HTMLElement>(':scope > a:last-child');
  again?.focus();
}
