import type { PadSnapshot } from '../input/gamepad';
import { createPadMemory } from '../platform/input/pad-hand';
import { nthPad } from '../platform/input/pad-select';
import { createCoverWatch } from '../platform/input/screen-cover';
import { dirFromPad, type BoardDir } from './board-cursor';
import type { FrameInput } from './board-frame';

/**
 * Board pad adapter: one polled pad snapshot (`nthPad(navigator.getGamepads(), 0)`) to the `pad` field of a frame input.
 * A button counts as pressed only on the up-to-down frame; `down` is the held state to pass back next frame.
 * With no `prevDown` (a pad's first poll) nothing is pressed: a button held through the fight is not a new press.
 * The D-pad (buttons 12-15) wins over the stick (axes 0 and 1) as [ax, ay]. A null pad (none, or disconnected) gives an
 * undefined `pad` and nothing held.
 */
export function padFrameInput(pad: PadSnapshot | null, prevDown: readonly boolean[] | undefined): { pad: FrameInput['pad']; down: boolean[] } {
  if (pad === null || pad.connected === false) return { pad: undefined, down: [] };
  const down = pad.buttons.map((b) => b.pressed);
  const pressed: number[] = [];
  down.forEach((d, i) => {
    if (d && prevDown !== undefined && prevDown[i] !== true) pressed.push(i);
  });
  const dx = Number(down[15] === true) - Number(down[14] === true);
  const dy = Number(down[13] === true) - Number(down[12] === true);
  return { pad: { pressed, axes: dx !== 0 || dy !== 0 ? [dx, dy] : [pad.axes[0] ?? 0, pad.axes[1] ?? 0] }, down };
}

interface BoardPadSeen {
  readonly polled: ReturnType<typeof padFrameInput>;
  /** The direction on this pad at its last reading, and at the one before. */
  readonly dir: BoardDir | undefined;
  readonly before: BoardDir | undefined;
  /** This pad's first reading. */
  readonly first: boolean;
}

/**
 * The Board's pad from one frame to the next, each pad on its own: what a second pad already holds when the first is pulled out is
 * not a new press, and its resting direction does not steer until it changes. The same goes for a pad's first reading (a new
 * Board, after a sleep, plugged in or back): the button that wakes it must not leave the Board or confirm a move, and an axis
 * that rests off centre must not drift the cursor. After a covering notice every reading is a first one again.
 */
export function createBoardPad(): (pads: ArrayLike<PadSnapshot | null> | null | undefined) => FrameInput['pad'] {
  let index: number | undefined;
  let resting: BoardDir | undefined;
  const remember = () => createPadMemory<BoardPadSeen>((p, was) => {
    const polled = padFrameInput(p, was?.polled.down);
    const [ax = 0, ay = 0] = polled.pad?.axes ?? [];
    return { polled, dir: dirFromPad(ax, ay), before: was?.dir, first: was === undefined };
  });
  const covered = createCoverWatch();
  let read = remember();
  return (pads) => {
    if (covered()) read = remember();
    const pad = nthPad(pads, 0);
    const seen = read(pads, pad);
    if (pad === null || seen === undefined) return undefined;
    if (seen.first) resting = seen.dir;
    else if (index !== undefined && pad.index !== index) resting = seen.before;
    index = pad.index;
    if (seen.dir !== resting) resting = undefined;
    const input = seen.polled.pad;
    return input !== undefined && resting !== undefined ? { ...input, axes: [0, 0] } : input;
  };
}
