/**
 * The Bonus Stage's pause: a fight's dialog, keys and pad button, without a fight. The dialog exists only while paused, because
 * the menus' pad navigation, which smashes the targets, stands down while a pause overlay is mounted (ui/pad-nav).
 */
import { createPauseDialog, type PauseDialog } from '../a11y/pause-dialog';
import { padConfigFor, pauseEdge } from '../input/gamepad';
import { firstPad, type PadSnapshot } from '../platform/input/pad-select';
import { onWake } from '../platform/wake-watch';

export interface BonusStagePause {
  readonly paused: boolean;
  pause(): void;
  /** Call on every tick, also while paused. */
  pollPad(): void;
  destroy(): void;
}

function playerPad(): PadSnapshot | null {
  try {
    return typeof navigator.getGamepads === 'function' ? firstPad(navigator.getGamepads()) : null;
  } catch {
    return null; // a permissions policy can refuse the read
  }
}

/** `onChange` runs after the menu opens or closes. */
export function bonusStagePause(onChange: () => void): BonusStagePause {
  let dialog: PauseDialog | undefined;
  /** True at first: a pause button still held from the fight just won is not a press. */
  let padDown = true;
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
  window.addEventListener('keydown', onKey);
  window.addEventListener('blur', pause);
  const stopWake = onWake(pause);
  return {
    get paused() {
      return dialog !== undefined;
    },
    pause,
    pollPad() {
      const cfg = padConfigFor(true);
      const edge = pauseEdge(padDown, playerPad(), cfg);
      padDown = edge.down;
      // A and B are menu keys here (B sends Escape), so a pause button rebound to either is left to them.
      if (edge.pressed && cfg.pauseButton > 1) toggle();
    },
    destroy() {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', pause);
      stopWake();
      dialog?.destroy();
      dialog = undefined;
    },
  };
}
