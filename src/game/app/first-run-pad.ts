/** The first-fight card's gamepad side: a pad sends no key or pointer events, so the card reads the pads itself. */
import { isPauseDialogOpen } from '../a11y/pause-dialog';
import { getPadOverrides, padButtonFor } from '../platform/input/pad-bindings';
import { createPressWatch, withButtonsUp, type PadSnapshot } from '../platform/input/pad-hand';

function readPads(): readonly (PadSnapshot | null)[] {
  try {
    return typeof navigator.getGamepads === 'function' ? Array.from(navigator.getGamepads()) : [];
  } catch {
    return [];
  }
}

/**
 * Calls `moved` at a button press or stick push that begins while `card` is on the page. What is already down when it starts
 * does not count, nor does the pause button, nor a press on the pause screen (the one that closes it included).
 * Stops once `ended()` is true or the card has left the page.
 */
export function watchPadMoves(card: Element, ended: () => boolean, moved: () => void): void {
  if (typeof navigator.getGamepads !== 'function' || typeof requestAnimationFrame !== 'function') return;
  const watch = createPressWatch();
  let paused = false;
  const pressed = (): boolean => {
    const pause = padButtonFor(getPadOverrides(), 'pause');
    return watch(readPads().map((p) => p && withButtonsUp(p, (i) => i === pause))).length > 0;
  };
  const frame = (): void => {
    if (ended() || !card.isConnected) return;
    const wasPaused = paused;
    paused = isPauseDialogOpen();
    // Read the pads even while paused, so what is held on the way out is not a new press.
    if (pressed() && !paused && !wasPaused) moved();
    else requestAnimationFrame(frame);
  };
  // The first reading only notes what is down. The card may not be on the page yet (a game with no scenes shows it at once).
  pressed();
  requestAnimationFrame(frame);
}
