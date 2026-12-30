import { createPadRelease } from '../platform/input/pad-hand';
import { firstPad, type PadSnapshot } from '../platform/input/pad-select';
import { createCoverWatch } from '../platform/input/screen-cover';

/** The story's gamepad buttons: A turns the page, B skips the story (the menus' own "choose" and "back"). */
const ACTIONS = [[0, 'advance'], [1, 'skip']] as const;

type CinematicPadAction = 'advance' | 'skip' | 'none';

export const padCaption = (text: string): string => text.replace('Press any key to continue', 'Press A to continue, B to skip');

/** The listed pads; none when the browser refuses the read. */
function listPads(): ArrayLike<PadSnapshot | null> {
  try {
    return typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
  } catch {
    return [];
  }
}

/**
 * One poll per frame. A button acts when let go, and must first be seen up, so one held from the screen before does not count
 * and a press never carries on to the next screen, or past a notice that covered this one.
 */
export function cinematicPad(): () => CinematicPadAction {
  const watch = (): ReturnType<typeof createPadRelease> => createPadRelease(ACTIONS.map(([button]) => button));
  const covered = createCoverWatch();
  let released = watch();
  return () => {
    if (covered()) released = watch();
    const pads = listPads();
    const letGo = released(pads, firstPad(pads));
    // Both at once: the later one, skip.
    return ACTIONS.filter(([button]) => letGo.includes(button)).at(-1)?.[1] ?? 'none';
  };
}
