import { describe, expect, it } from 'vitest';
import type { PadSnapshot } from '../input/gamepad';
import { newCursor } from './board-cursor';
import { frameStep, newBoardFrameModel } from './board-frame';
import { padFrameInput } from './board-pad-poll';
import { newBoardRun } from './board-run';

function snap(down: number[], axes: number[] = [0, 0]): PadSnapshot {
  return { connected: true, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) };
}

describe('padFrameInput', () => {
  it('reports button 8 once on the up-to-down frame, not while held', () => {
    const f0 = padFrameInput(snap([]), []);
    const f1 = padFrameInput(snap([8]), f0.down);
    const f2 = padFrameInput(snap([8]), f1.down);
    expect(f0.pad?.pressed).toEqual([]);
    expect(f1.pad?.pressed).toEqual([8]);
    expect(f2.pad?.pressed).toEqual([]);
  });

  it('maps axes 0 and 1 to [ax, ay]', () => {
    expect(padFrameInput(snap([], [0.9, -0.7, 0.3]), []).pad?.axes).toEqual([0.9, -0.7]);
  });

  it('gives no pad for a null or disconnected pad', () => {
    expect(padFrameInput(null, [true]).pad).toBeUndefined();
    expect(padFrameInput({ ...snap([8]), connected: false }, []).pad).toBeUndefined();
  });

  it('feeds frameStep: pad 8 plus Backspace ends the run with the concede line', () => {
    const m = newBoardFrameModel(newBoardRun(1), newCursor(0, 0));
    const { pad } = padFrameInput(snap([8]), []);
    const r = frameStep(m, { width: 800, height: 600, held: [], pressed: ['Backspace'], nowMs: 0, pad });
    expect(r.line).toMatch(/concedes, player (one|two) wins\./);
  });
});
