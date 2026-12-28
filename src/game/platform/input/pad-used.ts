/**
 * Whether the player has pressed something on a gamepad since the page loaded. Text over a fight names pad buttons only then,
 * so a keyboard player is not told about a pad they do not use. `pad-nav.ts` reports the presses (it reads the pad every
 * frame, in fights too).
 *
 * Also what the player last played with (`lastDevice`), for who owns Start on a gamepad (`pad-join.ts`): `pad-nav.ts` notes
 * menu keys and menu pad presses, and `pad-join.ts` Player 1's in a fight.
 */
import { resetHand } from './pad-hand';

export type Device = 'pad' | 'keys';

let used = false;
let last: Device | undefined;
const listeners = new Set<() => void>();

export const padUsed = (): boolean => used;

/** What the player last played with, menus included; undefined while they have only used the mouse. */
export const lastDevice = (): Device | undefined => last ?? (used ? 'pad' : undefined);

export function noteDevice(device: Device): void {
  last = device;
}

export function notePadUsed(): void {
  if (used) return;
  used = true;
  for (const f of [...listeners]) f();
}

/** Calls `fn` when the first pad press is seen; returns the remover. */
export function onPadUsed(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** Tests only. */
export function resetPadUsed(): void {
  used = false;
  last = undefined;
  resetHand();
}
