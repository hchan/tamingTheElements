import type { PadSnapshot } from '../input/gamepad';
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
