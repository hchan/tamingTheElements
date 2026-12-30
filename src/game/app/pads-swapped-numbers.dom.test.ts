// @vitest-environment happy-dom
/** Both pads of a two-player fight go (a hub, a dock) and come back the other way round: each is still its player's. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cmd } from '@core/index';
import { A, fight, frame, rig, sees, setUpRig, tapInFight, tearDownRig, unplugged, type FakePad } from './solo-second-pad-testkit';

vi.mock('../hud/action-bar-view', () => ({ ActionBarView: function () { /* none */ } }));
vi.mock('../a11y/pause-dialog', () => ({ createPauseDialog: () => ({ destroy: () => undefined, isOpen: false }), isPauseDialogOpen: () => false }));
vi.mock('../a11y/announcer', () => ({
  MATCH_START: 'start',
  MATCH_START_ONLINE: 'start-online',
  withHistory: <T>(fn: T): T => fn,
  createLiveRegion: () => ({ speak: () => undefined, destroy: () => undefined }),
  Announcer: class { say(): void { /* none */ } },
  announcerOptionsFor: () => ({}),
}));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));
vi.mock('../platform/test-hook', () => ({ counted: (w: unknown) => w }));

beforeEach(() => { setUpRig(); });
afterEach(tearDownRig);

type Fight = ReturnType<typeof fight>;
const read = (f: Fight): void => {
  f.keyboard.pollPad();
  f.second?.pollPad();
  sees(f.keyboard);
  sees(f.second);
  frame();
};

function pull(f: Fight, at: number): FakePad {
  const pad = rig.pads[at] as FakePad;
  rig.pads[at] = null;
  unplugged(at);
  read(f);
  return pad;
}
function plug(f: Fight, pad: FakePad, at: number): void {
  pad.index = at;
  rig.pads[at] = pad;
  read(f);
}

/** Both out, then Player 2's back first (on Player 1's number) and Player 1's after it. */
function swapNumbers(f: Fight): void {
  const one = pull(f, 0);
  const two = pull(f, 1);
  plug(f, two, 0);
  plug(f, one, 1);
}

describe('two pads that swap numbers', () => {
  it('each still drives its own player', () => {
    const f = fight('local2');
    swapNumbers(f);
    expect(tapInFight(f, 1, A)).toEqual({ one: Cmd.primary, two: 0 });
    expect(tapInFight(f, 0, A)).toEqual({ one: 0, two: Cmd.primary });
  });

  it('pulling the pad Player 1 has used still pauses', () => {
    const f = fight('local2');
    tapInFight(f, 0, A);
    swapNumbers(f);
    const before = f.toggles();
    pull(f, 1);
    expect(f.toggles()).toBe(before + 1);
  });

  it('pulling the pad Player 2 has used still pauses', () => {
    const f = fight('local2');
    tapInFight(f, 1, A);
    swapNumbers(f);
    const before = f.toggles();
    pull(f, 0);
    expect(f.toggles()).toBe(before + 1);
  });
});
