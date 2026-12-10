import type { PadSnapshot } from '../input/gamepad';
import type { FrameInput } from './board-frame';

/**
 * Board pad adapter: one polled pad snapshot (`nthPad(navigator.getGamepads(), 0)`) to the `pad` field of a frame input.
 * A button counts as pressed only on the up-to-down frame; `down` is the held state to pass back next frame.
 * Axes 0 and 1 become [ax, ay]. A null pad (none, or disconnected) gives an undefined `pad` and nothing held.
 */
export function padFrameInput(pad: PadSnapshot | null, prevDown: readonly boolean[]): { pad: FrameInput['pad']; down: boolean[] } {
  if (pad === null || pad.connected === false) return { pad: undefined, down: [] };
  const down = pad.buttons.map((b) => b.pressed);
  const pressed: number[] = [];
  down.forEach((d, i) => {
    if (d && prevDown[i] !== true) pressed.push(i);
  });
  return { pad: { pressed, axes: [pad.axes[0] ?? 0, pad.axes[1] ?? 0] }, down };
}
