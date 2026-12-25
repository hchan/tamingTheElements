import { claimPad } from '../platform/input/pad-owner';
import { dirFromKeys, dirFromPad, type BoardDir } from './board-cursor';

/** Board input mapping (docs/design/archon-board.md "Input"). Pure: no Phaser, no DOM. */
export type BoardAction = 'confirm' | 'cancel' | 'reach' | 'concede';

const KEY_ACTIONS: Readonly<Record<string, BoardAction>> = {
  Enter: 'confirm', NumpadEnter: 'confirm', Space: 'confirm', Escape: 'cancel', KeyR: 'reach', Backspace: 'concede',
};

/** Standard-mapping gamepad button indices: A, B, Y, Select (back). */
const PAD_ACTIONS: Readonly<Record<number, BoardAction>> = { 0: 'confirm', 1: 'cancel', 3: 'reach', 8: 'concede' };

/** KeyboardEvent.code to an action; undefined for any other key. */
export function actionFromKey(code: string): BoardAction | undefined {
  return Object.hasOwn(KEY_ACTIONS, code) ? KEY_ACTIONS[code] : undefined;
}

/** Standard-mapping pad button index to an action; undefined for any other button. */
export function actionFromPad(button: number): BoardAction | undefined {
  return PAD_ACTIONS[button];
}

export const REPEAT_MS = 250;
/** How long the give-up question stays open for its second press. */
export const CONCEDE_ASK_MS = 4000;

let escapeHolder: (() => boolean) | undefined;

/** The running Board claims Escape while `holds` says so, and the gamepad while it runs; returns the release. */
export function holdEscape(holds: () => boolean): () => void {
  escapeHolder = holds;
  const releasePad = claimPad();
  return () => {
    releasePad();
    if (escapeHolder === holds) escapeHolder = undefined;
  };
}

/** True when Escape belongs to the Board (something of its own to drop or finish), so the page must not leave. */
export function boardHoldsEscape(): boolean {
  return escapeHolder?.() === true;
}

/**
 * Stepper: one step when a direction is first pressed (or changes), then one more every REPEAT_MS while held.
 * Releasing (no direction) resets it, so the next press steps at once.
 */
export class DirRepeat {
  private dir: BoardDir | undefined;
  private nextAt = 0;

  /** Call every frame with the held direction and a monotonic time in ms; returns the step to take, if any. */
  update(dir: BoardDir | undefined, nowMs: number): BoardDir | undefined {
    if (dir === undefined) { this.dir = undefined; return undefined; }
    if (dir !== this.dir) { this.dir = dir; this.nextAt = nowMs + REPEAT_MS; return dir; }
    if (nowMs >= this.nextAt) { this.nextAt = nowMs + REPEAT_MS; return dir; }
    return undefined;
  }

  /** Convenience: held key codes. */
  updateKeys(held: Iterable<string>, nowMs: number): BoardDir | undefined {
    return this.update(dirFromKeys(held), nowMs);
  }

  /** Convenience: pad axes. */
  updatePad(ax: number, ay: number, nowMs: number): BoardDir | undefined {
    return this.update(dirFromPad(ax, ay), nowMs);
  }
}
