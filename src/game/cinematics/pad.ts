import { firstPad, type PadSnapshot } from '../platform/input/pad-select';

/** The story's gamepad buttons: A turns the page, B skips the story (the menus' own "choose" and "back"). */
const ACTIONS = [[0, 'advance'], [1, 'skip']] as const;

type CinematicPadAction = 'advance' | 'skip' | 'none';

export const padCaption = (text: string): string => text.replace('Press any key to continue', 'Press A to continue, B to skip');

/** The connected pad, or null (also when the browser refuses the read). */
function readPad(): PadSnapshot | null {
  try {
    return typeof navigator.getGamepads === 'function' ? firstPad(navigator.getGamepads()) : null;
  } catch {
    return null;
  }
}

/**
 * One poll per frame. A button acts when let go, and must first be seen up, so one held from the screen before does not count
 * and a press never carries on to the next screen.
 */
export function cinematicPad(): () => CinematicPadAction {
  const up = new Set<number>();
  const armed = new Set<number>();
  return () => {
    const pad = readPad();
    let action: CinematicPadAction = 'none';
    for (const [button, name] of ACTIONS) {
      if (pad?.buttons.at(button)?.pressed === true) {
        if (up.has(button)) armed.add(button);
        continue;
      }
      if (pad && armed.has(button)) action = name;
      armed.delete(button);
      if (pad) up.add(button);
    }
    return action;
  };
}
