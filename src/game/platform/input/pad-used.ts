/**
 * Whether the player has pressed something on a gamepad since the page loaded. Text over a fight names pad buttons only then,
 * so a keyboard player is not told about a pad they do not use. `pad-nav.ts` reports the presses (it reads the pad every
 * frame, in fights too).
 */
let used = false;
const listeners = new Set<() => void>();

export const padUsed = (): boolean => used;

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
}
