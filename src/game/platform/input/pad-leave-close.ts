/**
 * The online Leave prompt leaves the fight reading the pad (the match goes on), except for the B press that closes it: that
 * one is the prompt's until B is let go. A B already held as the prompt opens stays the fight's.
 */
import { createPadMemory, withButtonsUp, type PadSnapshot } from './pad-hand';

/** DOM id of the prompt (app/online-pad-leave). */
export const LEAVE_PROMPT_ID = 'onlineLeavePrompt';

/** The menus' "back" button (ui/pad-nav), whatever the fight has bound to it. */
const BACK = 1;

/** Call on every reading of the pads; returns `pad` with B shown up while its press belongs to the prompt. */
export function createLeaveClose(): (pads: ArrayLike<PadSnapshot | null> | null | undefined, pad: PadSnapshot | null) => PadSnapshot | null {
  const read = createPadMemory<{ readonly down: boolean; readonly taken: boolean }>((p, was) => {
    const down = p.buttons[BACK]?.pressed === true;
    // No DOM where the fight's input runs headless (the unit tests), so no prompt either.
    const fresh = was?.down === false && typeof document !== 'undefined' && document.getElementById(LEAVE_PROMPT_ID) !== null;
    return { down, taken: down && (was?.taken === true || fresh) };
  });
  return (pads, pad) => {
    const taken = read(pads, pad)?.taken === true;
    return pad !== null && taken ? withButtonsUp(pad, (i) => i === BACK) : pad;
  };
}
