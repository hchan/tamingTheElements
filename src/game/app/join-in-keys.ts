/**
 * Whose press counts in the join-in picker (join-in-screen.ts). Player 1 is still fighting behind it, so their Space, Enter and
 * pad never choose the friend's hero; the friend moves and picks with keys Player 1 has not bound (a pad friend: join-in-pad.ts).
 */
import { PAD_PRESS_EVENT } from '@ui/pad-nav';
import { boundCodes } from '../input/local-two';
import { codeLabel, type Bindings } from '../platform/input/bindings';

export interface JoinerKeys {
  readonly back: string | undefined;
  readonly on: string | undefined;
  readonly take: string | undefined;
}

/** Player 2's left, right and first attack, each replaced by a spare one where Player 1 uses it (the join key picks, last). */
export function joinerKeys(p1: Bindings, joinKey: string): JoinerKeys {
  const used = new Set(boundCodes(p1));
  const free = (...codes: readonly string[]): string | undefined => codes.find((c) => !used.has(c));
  const take = free('KeyU', 'KeyO', `Key${joinKey.toUpperCase()}`);
  // Where the join key has to pick, it is not also the move-left key (usually J).
  return { back: free(...['KeyJ', 'KeyI', 'KeyT'].filter((c) => c !== take)), on: free('KeyL', 'KeyK', 'KeyG'), take };
}

/** The picker's title suffix for a friend at the keyboard. */
export const joinerKeyWords = ({ back, on, take }: JoinerKeys): string =>
  back && on && take ? ` (${codeLabel(back)} and ${codeLabel(on)} move, ${codeLabel(take)} picks)` : '';

/** The friend's move and pick keys on the picker's buttons; true when the key was one of them. A held pick key never repeats. */
export function joinerKey(e: KeyboardEvent, keys: JoinerKeys, root: HTMLElement): boolean {
  const all = [...root.querySelectorAll('button')];
  const at = all.findIndex((b) => b === document.activeElement);
  if (e.code === keys.take) {
    if (!e.repeat) all[at]?.click();
    return true;
  }
  const by = e.code === keys.back ? -1 : e.code === keys.on ? 1 : 0;
  if (by === 0) return false;
  all[at < 0 ? 0 : (at + by + all.length) % all.length]?.focus({ focusVisible: true });
  return true;
}

const PRESS: ReadonlySet<string> = new Set(['Space', 'Enter', 'NumpadEnter']);

/**
 * While the root carries `data-fighter-keys` (Player 1 is at the keyboard), Space and Enter press none of its buttons; the
 * fighter's keyboard agent reads the same mark and keeps taking them for the hero. Returns the remover.
 */
export function keepFighterKeys(root: HTMLElement): () => void {
  const hold = (e: KeyboardEvent): void => {
    if (PRESS.has(e.code) && root.hasAttribute('data-fighter-keys')) e.preventDefault();
  };
  root.addEventListener('keydown', hold);
  root.addEventListener('keyup', hold);
  return () => {
    root.removeEventListener('keydown', hold);
    root.removeEventListener('keyup', hold);
  };
}

/**
 * Menu pad navigation reaches these buttons only when the friend joined on that pad (the root is then marked as its dialog);
 * any other time the menu pad is Player 1's, so its presses are turned away.
 */
export function keepFighterPad(root: HTMLElement): void {
  for (const b of root.querySelectorAll('button')) {
    b.addEventListener(PAD_PRESS_EVENT, (e) => {
      if (!root.hasAttribute('aria-modal')) e.preventDefault();
    });
  }
}
