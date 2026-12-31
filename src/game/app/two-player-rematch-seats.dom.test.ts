// @vitest-environment happy-dom
/** Two pads: Rematch and Restart mount a new fight, and each player keeps their own pad through it. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetJoinedPad } from '../platform/input/pad-join';
import { X, fight, rig, setUpRig, tapInFight, tearDownRig, teardown, type FakePad } from './solo-second-pad-testkit';

vi.mock('../hud/action-bar-view', () => ({ ActionBarView: function () { /* none */ } }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));

let first: FakePad | null;
let second: FakePad | null;

function mounted(): ReturnType<typeof fight> {
  teardown();
  const f = fight('local2');
  f.checkPads();
  return f;
}
/** Whose hero a press on the pad at `index` moves. */
function drives(f: ReturnType<typeof fight>, index: number): 'one' | 'two' | 'none' {
  const out = tapInFight(f, index, X);
  return out.one !== 0 ? 'one' : out.two !== 0 ? 'two' : 'none';
}

describe('two players, two pads', () => {
  beforeEach(() => {
    setUpRig();
    [first = null, second = null] = rig.pads;
  });
  afterEach(tearDownRig);

  it("leaves Player 2 their pad when Player 1's pad is out as the next fight starts, and Player 1 theirs when it returns", () => {
    const f = mounted();
    expect([drives(f, 0), drives(f, 1)]).toEqual(['one', 'two']);
    rig.pads = [null, second];
    const again = mounted();
    expect(drives(again, 1)).toBe('two');
    rig.pads = [first, second];
    again.keyboard.pollPad(); // a frame sees the pad back before its button is pressed
    expect([drives(again, 0), drives(again, 1)]).toEqual(['one', 'two']);
  });

  it("does not hand the absent player's seat to a spare pad that was plugged in beside theirs", () => {
    const spare = first && { ...first, index: 2, buttons: first.buttons.map((b) => ({ ...b })) };
    rig.pads = [first, second, spare];
    const f = mounted();
    expect([drives(f, 0), drives(f, 1)]).toEqual(['one', 'two']);
    rig.pads = [null, second, spare];
    const again = mounted();
    expect(drives(again, 2)).toBe('none');
    rig.pads = [first, second, spare];
    again.keyboard.pollPad(); // a frame sees the pad back before its button is pressed
    expect([drives(again, 0), drives(again, 1), drives(again, 2)]).toEqual(['one', 'two', 'none']);
  });

  it('keeps the sides when a pad came back on another number before the next fight', () => {
    const f = mounted();
    expect([drives(f, 0), drives(f, 1)]).toEqual(['one', 'two']);
    rig.pads = [null, second, first && { ...first, index: 2 }];
    const again = mounted();
    expect([drives(again, 2), drives(again, 1)]).toEqual(['one', 'two']);
  });

  it('deals the pads afresh after the hero picker', () => {
    const f = mounted();
    expect(drives(f, 1)).toBe('two');
    rig.pads = [null, second];
    forgetJoinedPad();
    expect(drives(mounted(), 1)).toBe('one');
  });
});
