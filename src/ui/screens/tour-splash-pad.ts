/**
 * Gamepad A on the World Tour versus splash. The splash has no button for the menu keys (`pad-nav.ts`) to press, so it reads the
 * pad itself and clicks the page, which is the caller's skip.
 */
import { writeWords } from '../dom';
import { createPadRelease } from '../../game/platform/input/pad-hand';
import { firstPad, type PadSnapshot } from '../../game/platform/input/pad-select';

export const SPLASH_SKIP = 'Press Enter, Space or tap to skip.';
export const SPLASH_SKIP_PAD = 'Press A, Enter, Space or tap to skip.';

/** The listed pads; none when the browser refuses the read. */
function listPads(): ArrayLike<PadSnapshot | null> {
  try {
    return navigator.getGamepads();
  } catch {
    return [];
  }
}

/**
 * Names A on `line` while a pad is connected, and clicks `page` when A is pressed and let go. A must first be seen up, so a button
 * held from the screen before does not count; acting on release keeps the press out of the fight. Polls only while `page` is in
 * the document (the caller adds it before the first frame).
 */
export function skipSplashByPad(page: HTMLElement, line: HTMLElement): void {
  if (typeof navigator.getGamepads !== 'function' || typeof requestAnimationFrame !== 'function') return;
  const released = createPadRelease([0]);
  const poll = (): void => {
    if (!page.isConnected) return;
    const pads = listPads();
    const pad = firstPad(pads);
    writeWords(line, pad ? SPLASH_SKIP_PAD : SPLASH_SKIP);
    if (released(pads, pad).length > 0) {
      page.click();
      return;
    }
    requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
}
