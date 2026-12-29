/**
 * Gamepad A on the World Tour versus splash. The splash has no button for the menu keys (`pad-nav.ts`) to press, so it reads the
 * pad itself and clicks the page, which is the caller's skip.
 */
import { writeWords } from '../dom';
import { firstPad, type PadSnapshot } from '../../game/platform/input/pad-select';

export const SPLASH_SKIP = 'Press Enter, Space or tap to skip.';
export const SPLASH_SKIP_PAD = 'Press A, Enter, Space or tap to skip.';

/** The connected pad, or null (also when the browser refuses the read). */
function readPad(): PadSnapshot | null {
  try {
    return firstPad(navigator.getGamepads());
  } catch {
    return null;
  }
}

/**
 * Names A on `line` while a pad is connected, and clicks `page` when A is pressed and let go. A must first be seen up, so a button
 * held from the screen before does not count; acting on release keeps the press out of the fight. Polls only while `page` is in
 * the document (the caller adds it before the first frame).
 */
export function skipSplashByPad(page: HTMLElement, line: HTMLElement): void {
  if (typeof navigator.getGamepads !== 'function' || typeof requestAnimationFrame !== 'function') return;
  let up = false;
  let pressed = false;
  const poll = (): void => {
    if (!page.isConnected) return;
    const pad = readPad();
    const text = pad ? SPLASH_SKIP_PAD : SPLASH_SKIP;
    writeWords(line, text);
    const down = pad?.buttons[0]?.pressed === true;
    if (pad && !down && pressed) {
      page.click();
      return;
    }
    pressed = down && (pressed || up);
    up = pad !== null && !down;
    requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
}
