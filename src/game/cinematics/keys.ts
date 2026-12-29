interface CinematicKey {
  readonly code: string;
  readonly repeat: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
}

type CinematicKeyAction = 'skip' | 'advance' | 'none';

/** Keys that only modify another, or belong to the browser or the system (tabs, screenshot, volume): no "press a key". */
const NOT_A_PRESS = /^(Shift|Control|Alt|Meta|OS|AudioVolume|Media)|^(CapsLock|Tab|PrintScreen|ContextMenu|F\d+)$/;

/**
 * What a key press does in a cinematic: Escape or Enter skips the whole chain (keyboard equivalent of the Skip
 * button); any other key advances a "press a key" step. Auto-repeat does nothing, so a key still held from the
 * menu that started the cinematic cannot skip or advance it, and neither does a shortcut (Cmd+C, a screenshot).
 */
export function cinematicKeyAction(k: CinematicKey): CinematicKeyAction {
  if (k.repeat || k.ctrlKey === true || k.metaKey === true || k.altKey === true || NOT_A_PRESS.test(k.code)) return 'none';
  if (k.code === 'Escape' || k.code === 'Enter' || k.code === 'NumpadEnter') return 'skip';
  return 'advance';
}
