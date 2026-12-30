import { afterEach, describe, expect, it } from 'vitest';
import type { PadSnapshot } from '../input/gamepad';
import { setPadDeadzone, PAD_DEADZONE_DEFAULT } from '../platform/input/pad-bindings';
import { newCursor } from './board-cursor';
import { frameStep, newBoardFrameModel } from './board-frame';
import { createBoardPad, padFrameInput } from './board-pad-poll';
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

  it.each([[12, [0, -1]], [13, [0, 1]], [14, [-1, 0]], [15, [1, 0]]])('D-pad button %i points like the stick', (button, axes) => {
    expect(padFrameInput(snap([button]), []).pad?.axes).toEqual(axes);
  });

  it('the D-pad wins over the stick, and two buttons make a diagonal', () => {
    expect(padFrameInput(snap([12, 15], [-1, 1]), []).pad?.axes).toEqual([1, -1]);
  });

  it('with no earlier state (after a sleep) a button already down is not a press', () => {
    const first = padFrameInput(snap([0]), undefined);
    expect(first.pad?.pressed).toEqual([]);
    expect(padFrameInput(snap([0, 1]), first.down).pad?.pressed).toEqual([1]);
  });

  it('gives no pad for a null or disconnected pad', () => {
    expect(padFrameInput(null, [true]).pad).toBeUndefined();
    expect(padFrameInput({ ...snap([8]), connected: false }, []).pad).toBeUndefined();
  });

  it('feeds frameStep: pad 8 plus Backspace ends the run with the concede line', () => {
    const m = newBoardFrameModel(newBoardRun(1), newCursor(0, 0));
    const { pad } = padFrameInput(snap([8]), []);
    const r = frameStep(m, { width: 800, height: 600, held: [], pressed: ['Backspace'], nowMs: 0, pad });
    expect(r.line).toContain('You concede, the computer wins.');
  });
});

describe('createBoardPad', () => {
  const at = (index: number, down: number[]): PadSnapshot => ({ ...snap(down), index });

  it('a direction resting on the second pad steers only once it changes', () => {
    const read = createBoardPad();
    read([at(0, []), at(1, [13])]);
    expect(read([null, at(1, [13])])?.axes).toEqual([0, 0]);
    expect(read([null, at(1, [13])])?.axes).toEqual([0, 0]);
    expect(read([null, at(1, [])])?.axes).toEqual([0, 0]);
    expect(read([null, at(1, [13])])?.axes).toEqual([0, 1]);
  });

  it('the button that wakes a plugged-back pad is not a press, and the next one is', () => {
    const read = createBoardPad();
    read([at(0, [])]);
    expect(read([null])).toBeUndefined();
    expect(read([at(0, [9])])?.pressed).toEqual([]);
    read([at(0, [])]);
    expect(read([at(0, [9])])?.pressed).toEqual([9]);
  });

  it('a pad first listed while the Board is up presses nothing with what it already holds', () => {
    const read = createBoardPad();
    read([null]);
    expect(read([at(0, [0, 9])])?.pressed).toEqual([]);
    read([at(0, [])]);
    expect(read([at(0, [9])])?.pressed).toEqual([9]);
  });

  it('an axis resting off centre at first sight does not drift the cursor, and a push elsewhere steers', () => {
    const read = createBoardPad();
    const wheel = (y: number): PadSnapshot => ({ ...snap([], [0, y]), index: 0 });
    expect(read([wheel(-1)])?.axes).toEqual([0, 0]);
    expect(read([wheel(-1)])?.axes).toEqual([0, 0]);
    expect(read([wheel(1)])?.axes).toEqual([0, 1]);
  });

  it('after a sleep a held button is not a press, and a later one is', () => {
    const read = createBoardPad();
    expect(read([at(0, [8])])?.pressed).toEqual([]);
    expect(read([at(0, [])])?.pressed).toEqual([]);
    expect(read([at(0, [8])])?.pressed).toEqual([8]);
  });
});

describe('the stick deadzone from Settings on the Board', () => {
  afterEach(() => { setPadDeadzone(PAD_DEADZONE_DEFAULT); });

  it('a drifting stick inside a raised deadzone does not move the cursor, and a push past it does', () => {
    setPadDeadzone(0.8);
    const m = newBoardFrameModel(newBoardRun(1), newCursor(2, 2));
    const read = createBoardPad();
    const frame = (x: number, nowMs: number): void => {
      frameStep(m, { width: 800, height: 600, held: [], pressed: [], nowMs, pad: read([snap([], [x, 0])]) });
    };
    frame(0.7, 0);
    expect(m.cursor).toMatchObject({ x: 2, y: 2 });
    frame(0.9, 1000);
    expect(m.cursor).toMatchObject({ x: 3, y: 2 });
  });
});
