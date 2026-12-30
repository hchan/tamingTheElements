/**
 * The Bonus Stage's pause: a fight's dialog, keys and pad button, without a fight. The dialog exists only while paused, because
 * the menus' pad navigation, which smashes the targets, stands down while a pause overlay is mounted (ui/pad-nav).
 */
import { createPauseDialog, type PauseDialog } from '../a11y/pause-dialog';
import { padConfigFor, pauseEdge } from '../input/gamepad';
import { isPadMenuButton } from '../platform/input/pad-bindings';
import { createPadPress } from '../platform/input/pad-hand';
import { firstPad, type PadSnapshot } from '../platform/input/pad-select';
import { lastDevice } from '../platform/input/pad-used';
import { onWake } from '../platform/wake-watch';

export interface BonusStagePause {
  readonly paused: boolean;
  pause(): void;
  /** Call on every tick, also while paused. */
  pollPad(): void;
  destroy(): void;
}

function listPads(): ArrayLike<PadSnapshot | null> {
  try {
    return typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
  } catch {
    return []; // a permissions policy can refuse the read
  }
}

/** `onChange` runs after the menu opens or closes. */
export function bonusStagePause(onChange: () => void): BonusStagePause {
  let dialog: PauseDialog | undefined;
  /** A button already held on a pad, as from the fight just won, is not a press. */
  const pausePressed = createPadPress((p) => pauseEdge(false, p, padConfigFor(true)).down);
  /** The pad the player would be playing on, as last listed. */
  let mine: number | undefined;
  const resume = (): void => {
    if (!dialog) return;
    dialog.close();
    dialog.destroy();
    dialog = undefined;
    onChange();
  };
  const pause = (): void => {
    if (dialog) return;
    dialog = createPauseDialog({ onResume: resume });
    dialog.open();
    onChange();
  };
  const toggle = (): void => {
    if (dialog) resume();
    else pause();
  };
  // On the window, after the dialog's own listener: an Escape that has just resumed arrives already handled.
  const onKey = (e: KeyboardEvent): void => {
    const escape = e.key === 'Escape' && !e.defaultPrevented;
    const shiftP = e.shiftKey && e.code === 'KeyP' && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (!escape && !shiftP) return;
    e.preventDefault();
    if (!e.repeat) toggle();
  };
  // As in a fight (arena-input): the time waits for a player whose pad came unplugged.
  const onPadLost = (e: GamepadEvent): void => {
    if (e.gamepad.index === mine && lastDevice() === 'pad') pause();
  };
  window.addEventListener('gamepaddisconnected', onPadLost);
  window.addEventListener('keydown', onKey);
  window.addEventListener('blur', pause);
  const stopWake = onWake(pause);
  return {
    get paused() {
      return dialog !== undefined;
    },
    pause,
    pollPad() {
      const pads = listPads();
      const pad = firstPad(pads);
      mine = pad?.index ?? mine;
      // A pause button rebound to a menu button pauses, and in the menu is the menu's (B sends Escape, which resumes).
      if (pausePressed(pads, pad) && !(dialog && isPadMenuButton(padConfigFor(true).pauseButton))) toggle();
    },
    destroy() {
      window.removeEventListener('gamepaddisconnected', onPadLost);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', pause);
      stopWake();
      dialog?.destroy();
      dialog = undefined;
    },
  };
}
