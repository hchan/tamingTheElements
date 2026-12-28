// @vitest-environment happy-dom
/**
 * Every way of sitting down at a one-player fight with gamepads, each with and without a friend's join on offer. A script is
 * the presses in order with what each did: `A1=hero` is A on the second pad driving Player 1's hero, `S0=pick` Start on the
 * first opening the friend's picker.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Cmd } from '@core/index';
import { A, DOWN, fakePad, fight, join, keyInFight, menuKey, menuKeys, MENU, picking, rig, setUpRig, startInFight, tapInFight, tearDownRig, teardown } from './solo-second-pad-testkit';

const menus = (html: string): ReturnType<typeof menuKeys> => {
  document.body.insertAdjacentHTML('beforeend', html);
  return menuKeys();
};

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

afterEach(tearDownRig);

interface SetUp {
  readonly name: string;
  /** How many pads are plugged in (default 2). */
  readonly pads?: number;
  /** The pads that pressed a button in the menus, in order. */
  readonly menu?: readonly number[];
  /** The fight was started with the keyboard (else the mouse). */
  readonly keys?: boolean;
  /** A pad asleep as the fight starts. */
  readonly asleep?: number;
  readonly join: string;
  readonly alone: string;
}

const six = 'A0=hero A0=hero A0=hero A0=hero A0=hero A0=hero';
const SET_UPS: readonly SetUp[] = [
  { name: 'an idle pad bumped once', menu: [0], join: 'A1=- A0=hero S1=pick', alone: 'A1=hero A0=hero A1=- S1=-' },
  { name: 'a friend\'s pad touched, then a key', join: 'A1=hero K=hero A1=- S1=pick', alone: 'A1=hero K=hero A1=hero' },
  { name: 'a pad that sleeps and returns', menu: [1], asleep: 1, join: 'W1 A1=hero S1=pause', alone: 'W1 A1=hero S1=pause' },
  { name: 'one pad only', pads: 1, join: 'A0=hero S0=pause', alone: 'A0=hero S0=pause' },
  { name: 'keyboard only', pads: 0, keys: true, join: 'K=hero K=hero', alone: 'K=hero K=hero' },
  { name: 'a keyboard player and a friend with the only pad', pads: 1, keys: true, join: 'S0=pick', alone: 'S0=pause' },
  { name: 'a player who uses only the second pad', menu: [1], join: 'A1=hero A1=hero S1=pause S0=pick', alone: 'A1=hero A1=hero S1=pause S0=-' },
  { name: 'only the second pad, unused in the menus', join: 'A1=hero S1=pick', alone: 'A1=hero S1=pause' },
  { name: 'both pads tried in the menus, the first one played', menu: [0, 1], join: 'A0=hero A0=hero A1=- A0=hero S1=pick', alone: 'A0=hero A0=hero A1=- A0=hero S1=-' },
  { name: 'both tried, the second presses Start after one press of the first', menu: [0, 1], join: 'A0=hero S1=pick A0=hero', alone: 'A0=hero S1=pause A0=-' },
  { name: 'a friend\'s pad in the menus, keyboard start, the first pad played', menu: [1], keys: true, join: `${six} S0=pause S1=pick`, alone: `${six} S0=pause S1=-` },
  { name: 'the same, the second pad pressing first: a friend, or a second-pad player who started by keyboard', menu: [1], keys: true, join: 'A1=- A0=hero S1=pick', alone: 'A1=hero A0=- S1=pause' },
  { name: 'the same, Start on the first pad before anything', menu: [1], keys: true, join: 'S0=pick', alone: 'S0=pause' },
  { name: 'seats after the second pad joins', menu: [0], join: 'S1=pick L A1=two A0=hero', alone: 'L A1=two A0=hero' },
  { name: 'seats after the first pad joins', menu: [1], join: 'S0=pick L A0=two A1=hero', alone: 'L A0=two A1=hero' },
  { name: 'seats after a lent pad joins', join: 'A1=hero S1=pick L A1=two A0=hero', alone: 'L A1=two A0=hero' },
];

/** Plays `script` in this set-up and says what each press did. */
function play(setUp: SetUp, offer: boolean, script: string): string {
  setUpRig(setUp.pads);
  const m = menus(MENU);
  for (const n of setUp.menu ?? []) m.press(n, DOWN);
  if (setUp.keys) menuKey();
  if (setUp.asleep !== undefined) rig.pads[setUp.asleep] = null;
  let f = fight();
  let root = offer ? join() : () => document.createElement('div');
  return script.split(' ').map((token) => {
    const act = token.split('=')[0] ?? '';
    const n = Number(act.slice(1));
    if (act === 'L') {
      root().querySelector('button')?.click();
      teardown();
      f = fight('local2');
      root = () => document.createElement('div');
      return act;
    }
    if (act.startsWith('W')) {
      rig.pads[n] = fakePad(n);
      f.keyboard.pollPad();
      return act;
    }
    if (act === 'K') return `K=${(keyInFight(f) & Cmd.right) !== 0 ? 'hero' : '-'}`;
    if (act.startsWith('A')) {
      const out = tapInFight(f, n, A);
      return `${act}=${(out.one & Cmd.primary) !== 0 ? 'hero' : out.two > 0 && (out.two & Cmd.primary) !== 0 ? 'two' : '-'}`;
    }
    const paused = f.toggles();
    const was = picking(root());
    startInFight(f, n);
    return `${act}=${f.toggles() > paused ? 'pause' : !was && picking(root()) ? 'pick' : '-'}`;
  }).join(' ');
}

describe.each(SET_UPS)('$name', (setUp) => {
  it('with a join on offer', () => {
    expect(play(setUp, true, setUp.join)).toBe(setUp.join);
  });

  it('with none', () => {
    expect(play(setUp, false, setUp.alone)).toBe(setUp.alone);
  });
});
