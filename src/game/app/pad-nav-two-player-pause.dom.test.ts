// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPauseDialog, type PauseDialog } from '../a11y/pause-dialog';
import type { PadSnapshot } from '../platform/input/pad-select';
import { createPadNav } from '../../ui/pad-nav';

const A = 0;
const B = 1;
const DOWN = 13;

const pad = (index: number, ...down: number[]): PadSnapshot => ({
  index,
  connected: true,
  axes: [0, 0],
  buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i) })),
});

let pads: PadSnapshot[] = [];
let dialog: PauseDialog | undefined;
let poll: (nowMs: number) => boolean;
let now = 0;

/** One frame with Player 2's pad holding `down`; Player 1's rests. */
const two = (...down: number[]): void => {
  pads = [pad(0), pad(1, ...down)];
  now += 1000;
  poll(now);
};

describe('two players: the pause menu by gamepad', () => {
  const onResume = vi.fn();
  beforeEach(() => {
    onResume.mockReset();
    vi.stubGlobal('navigator', { getGamepads: () => pads });
    dialog = createPauseDialog({ onResume, onPause: () => undefined, onConcede: () => undefined, twoPlayers: true });
    poll = createPadNav(document);
  });
  afterEach(() => {
    dialog?.destroy();
    vi.unstubAllGlobals();
  });

  it("Player 2's B resumes and their d-pad reaches the buttons", () => {
    two();
    dialog?.open();
    two();
    two(DOWN);
    two();
    expect(document.activeElement?.id).toBe('pauseGiveUp');
    two(B);
    two();
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('a button Player 2 held as the fight was paused is no press', () => {
    two(A);
    dialog?.open();
    two(A);
    two();
    expect(onResume).not.toHaveBeenCalled();
  });
});
