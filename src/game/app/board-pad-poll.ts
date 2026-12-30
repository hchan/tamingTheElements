import type { PadSnapshot } from '../input/gamepad';
import { createPadMemory } from '../platform/input/pad-hand';
import { nthPad } from '../platform/input/pad-select';
import { dirFromPad, type BoardDir } from './board-cursor';
import type { FrameInput } from './board-frame';

/**
 * Board pad adapter: one polled pad snapshot (`nthPad(navigator.getGamepads(), 0)`) to the `pad` field of a frame input.
 * A button counts as pressed only on the up-to-down frame; `down` is the held state to pass back next frame.
 * With no `prevDown` (first poll after a sleep) nothing is pressed: a button held through the fight is not a new press.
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
}

/**
 * The Board's pad from one frame to the next, each pad on its own: what a second pad already holds when the first is pulled out is
 * not a new press, and its resting direction does not steer until it changes. After a sleep the first reading presses nothing,
 * nor does that of a pad plugged back in: the button that wakes it must not leave the Board or confirm a move.
 */
export function createBoardPad(asleep = false): (pads: ArrayLike<PadSnapshot | null> | null | undefined) => FrameInput['pad'] {
  let first = asleep;
  const known = new Set<number | undefined>();
  let index: number | undefined;
  let resting: BoardDir | undefined;
  const read = createPadMemory<BoardPadSeen>((p, was) => {
    const polled = padFrameInput(p, was ? was.polled.down : first || known.has(p.index) ? undefined : []);
    known.add(p.index);
    const [ax = 0, ay = 0] = polled.pad?.axes ?? [];
    return { polled, dir: dirFromPad(ax, ay), before: was?.dir };
  });
  return (pads) => {
    const pad = nthPad(pads, 0);
    const seen = read(pads, pad);
    first = false;
    if (pad === null || seen === undefined) return undefined;
    if (index !== undefined && pad.index !== index) resting = seen.before;
    index = pad.index;
    if (seen.dir !== resting) resting = undefined;
    const input = seen.polled.pad;
    return input !== undefined && resting !== undefined ? { ...input, axes: [0, 0] } : input;
  };
}
