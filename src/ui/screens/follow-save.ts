/** An open page of the save, or of the key names, is drawn again when another tab writes it. */
import { watchStoredKey } from '../../game/platform/storage/watch-stored-key';
import { SAVE_KEY } from '../../game/platform/storage/save-store';
import { getBindings } from '../../game/platform/input/bindings';
import { getPadOverrides, PAD_BINDINGS_KEY } from '../../game/platform/input/pad-bindings';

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

/** The open parts that follow a stored record, under one listener for the whole page: a screen left behind adds none. */
const following = new Set<{ readonly node: Node; readonly keys: readonly string[]; readonly run: () => void }>();

function dropLeft(): void {
  for (const f of following) if (!f.node.isConnected) following.delete(f);
}

(globalThis as { addEventListener?: (type: 'storage', fn: (e: { readonly key: string | null }) => void) => void }).addEventListener?.('storage', (e) => {
  dropLeft();
  for (const f of following) if (e.key !== null && f.keys.includes(e.key)) f.run();
});

/**
 * Runs `redraw` when another tab writes one of `keys`, for as long as `node` is on the page (it must be put there by the
 * end of this task). `redraw` rewrites text in place, never the control that has the keyboard.
 */
export function followStored(node: Node, keys: readonly string[], redraw: () => void): void {
  following.add({ node, keys, run: redraw });
  queueMicrotask(dropLeft);
}

const keysNow = (): string => JSON.stringify([getBindings(), getPadOverrides()]);

/** `followStored` for the key names: a rebind of a key or gamepad button (bindings.ts and pad-bindings.ts listen first). */
export function followKeys(node: Node, redraw: () => void): void {
  let drawn = keysNow();
  followStored(node, [SAVE_KEY, PAD_BINDINGS_KEY], () => {
    const now = keysNow();
    if (now === drawn) return;
    drawn = now;
    redraw();
  });
}

/** Puts each `selector` element of `fresh` in place of its twin under `old`. */
export function swapEach(old: ParentNode, fresh: ParentNode, selector: string): void {
  const now = fresh.querySelectorAll(selector);
  old.querySelectorAll(selector).forEach((n, i) => {
    const twin = now[i];
    if (twin) n.replaceWith(twin);
  });
}
