// @vitest-environment happy-dom
/**
 * A computer may list an idle device first (a spare pad, a wheel, a virtual pad). A person playing alone uses whichever pad
 * they press: in menus and in one-player fights it becomes Player 1's. Seats of two players never move on a button.
 * The menu keys, the join screen and the fight's input are the real ones; only the views are faked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cmd } from '@core/index';
import { create as createPickerInput, type PickInputHandlers } from '@ui/screens/pick-input';
import { cameByPad } from '../platform/input/pad-join';
import { claimPad } from '../platform/input/pad-owner';
import { firstPad } from '../platform/input/pad-select';
import { DEFAULT_PICK } from './arcade-pick';
import { resultsScreenView } from './arcade-results-view';
import type { ArcadeResult } from './arcade-setup';
import { createPadLeave } from './online-pad-leave';
import { A, DOWN, MENU, RB, RIGHT, START, X, cleanups, fakePad, fight, frame, hold, join, keyInFight, menuKey, menuKeys, picking, push, rig, sees, setUpRig, startInFight, tapInFight, tearDownRig, teardown, unplugged } from './solo-second-pad-testkit';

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

beforeEach(() => { setUpRig(); });
afterEach(tearDownRig);

describe('menus', () => {
  it('follow whichever pad is pressed, and back again', () => {
    const m = menus(MENU);
    m.press(1, DOWN);
    m.press(1, DOWN);
    expect(m.focused()).toBe('two');
    m.press(0, DOWN);
    expect(m.focused()).toBe('three');
  });

  it('are not taken by an axis that rests off centre on the idle device', () => {
    const wheel = rig.pads[0];
    if (wheel) wheel.axes = [0, 1, 0, 0];
    const m = menus(MENU);
    m.press(1, DOWN);
    m.press(1, DOWN);
    expect(m.focused()).toBe('two');
  });

  it('seat Player 1 in the next fight on the pad that worked them', () => {
    menus(MENU).press(1, DOWN);
    expect(tapInFight(fight(), 1, A).one & Cmd.primary).toBe(Cmd.primary);
  });

  it('let the pressed pad work the one-player hero picker', () => {
    const calls: string[] = [];
    let frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
    const m = menus('<div class="rosterPick"><button id="hero" class="heroTile vsCursor1">Hero</button></div>');
    const handlers: PickInputHandlers = {
      move: (s, dx) => calls.push(`move${String(s)}:${String(dx)}`),
      pick: (s) => calls.push(`pick${String(s)}`),
      cancel: () => undefined, random: () => undefined, fight: () => undefined, escape: () => undefined,
    };
    cleanups.push(createPickerInput(handlers), () => { vi.unstubAllGlobals(); });
    const picker = (): void => { for (const f of frames.splice(0)) f(); };
    picker();
    // As in the app: the menu keys see the press first, the picker on the same frame.
    hold(1, RIGHT, true);
    m.press(1, RIGHT);
    hold(1, RIGHT, true);
    picker();
    hold(1, RIGHT, false);
    picker();
    hold(1, RIGHT, true);
    picker();
    expect(calls).toContain('move0:1');
    expect(calls).not.toContain('move1:1');
    frames = [];
  });

  it.each([
    ['Start, with no pad of Player 1\'s known yet', START, false],
    ['A, with Player 1\'s pad known', A, true],
  ])('leave Player 1\'s place alone on a friend\'s press while a join is offered: %s', (_name, button, known) => {
    const m = menus(MENU);
    if (known) m.press(0, DOWN);
    join();
    m.press(1, button);
    expect(tapInFight(fight(), 0, A).one & Cmd.primary).toBe(Cmd.primary);
  });

  it('follow the pressed pad on the Board, which claims it inside a fight\'s host', () => {
    cleanups.push(claimPad());
    menus('<div id="battle"><div id="game"></div></div>').press(1, A);
    expect(firstPad(navigator.getGamepads())?.index).toBe(1);
  });

  it('follow the pressed pad on an online end panel, with the finished arena behind it', () => {
    const m = menus(`<div class="onlineQuick">${MENU}</div><div id="pauseOverlay" hidden></div>`);
    m.press(1, DOWN);
    m.press(1, DOWN);
    expect(m.focused()).toBe('two');
  });
});

describe('a one-player fight with no friend to join', () => {
  it.each(['solo', 'online'] as const)('%s: the pressed pad becomes Player 1\'s, from that press on', (mode) => {
    const f = fight(mode);
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(Cmd.primary);
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(Cmd.primary);
  });

  it('pauses with the first Start on the pressed pad', () => {
    const f = fight();
    tapInFight(f, 1, START);
    expect(f.toggles()).toBe(1);
  });

  it('follows a player who used the keyboard in the menus', () => {
    menuKey();
    expect(tapInFight(fight(), 1, A).one & Cmd.primary).toBe(Cmd.primary);
  });

  it('keeps the pad Player 1 has used in this fight', () => {
    const f = fight();
    tapInFight(f, 0, A);
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(0);
    expect(tapInFight(f, 0, A).one & Cmd.primary).toBe(Cmd.primary);
  });

  it('keeps Player 1\'s used pad lost: another press does not take over, its return does', () => {
    const f = fight();
    tapInFight(f, 0, A);
    rig.pads = [null, rig.pads[1] ?? null];
    f.keyboard.pollPad();
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(0);
    rig.pads = [fakePad(0), rig.pads[1] ?? null];
    f.keyboard.pollPad();
    expect(tapInFight(f, 0, A).one & Cmd.primary).toBe(Cmd.primary);
  });

  it('online: the leave prompt opens with the pressed pad', () => {
    const f = fight('online');
    const screen = document.createElement('div');
    document.body.append(screen);
    const leave = createPadLeave(screen, vi.fn());
    leave.watch(true);
    cleanups.push(() => { leave.watch(false); });
    frame();
    hold(1, START, true);
    f.keyboard.pollPad();
    frame();
    expect(leave.isOpen).toBe(true);
  });
});

describe('a one-player fight a friend may join', () => {
  it('a player who used only the mouse: the pressed pad drives their hero', () => {
    const f = fight();
    join();
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(Cmd.primary);
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(Cmd.primary);
  });

  it('a player who worked the menus with the second pad keeps it; Start on the first is the friend\'s', () => {
    menus(MENU).press(1, DOWN);
    const f = fight();
    const root = join();
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(Cmd.primary);
    hold(0, START, true);
    f.keyboard.pollPad();
    frame();
    expect(f.toggles()).toBe(0);
    expect(picking(root())).toBe(true);
  });

  it('a friend\'s button does not take the pad Player 1 brought from the menus', () => {
    menus(MENU).press(0, DOWN);
    const f = fight();
    join();
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(0);
    expect(tapInFight(f, 0, A).one & Cmd.primary).toBe(Cmd.primary);
  });

  it('a friend\'s button does not take over when Player 1\'s own pad is lost', () => {
    menus(MENU).press(0, DOWN);
    const f = fight();
    join();
    rig.pads = [null, rig.pads[1] ?? null];
    f.keyboard.pollPad();
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(0);
  });

  it('Start on the second pad stays the friend\'s even before Player 1 has pressed anything', () => {
    const f = fight();
    const root = join();
    hold(1, START, true);
    f.keyboard.pollPad();
    frame();
    expect(f.toggles()).toBe(0);
    expect(picking(root())).toBe(true);
    expect(tapInFight(f, 0, A).one & Cmd.primary).toBe(Cmd.primary);
  });

  it('a keyboard Player 1 is left as before: a second pad stays free for the friend', () => {
    menuKey();
    const f = fight();
    join();
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(0);
    expect(tapInFight(f, 0, A).one & Cmd.primary).toBe(Cmd.primary);
  });
});

describe('two players', () => {
  it('a button never moves a seat in their fight', () => {
    const f = fight('local2');
    expect(tapInFight(f, 1, A)).toEqual({ one: 0, two: Cmd.primary });
    expect(tapInFight(f, 0, A)).toEqual({ one: Cmd.primary, two: 0 });
  });

  it('a press on their results page leaves Player 1\'s pad for the rematch', () => {
    menus(MENU).press(0, DOWN);
    const result = { outcome: 'win', pick: { ...DEFAULT_PICK, local: true }, seconds: 30, stats: [], seed: 1 } as unknown as ArcadeResult;
    const m = menus('<div></div>');
    document.body.append(resultsScreenView(result, vi.fn(), vi.fn()));
    m.press(1, DOWN);
    expect(tapInFight(fight('local2'), 0, A)).toEqual({ one: Cmd.primary, two: 0 });
  });

  it('start with Player 1 on the pad that worked the menus, Player 2 on the other', () => {
    menus(MENU).press(1, DOWN);
    const f = fight('local2');
    expect(tapInFight(f, 1, A)).toEqual({ one: Cmd.primary, two: 0 });
    expect(tapInFight(f, 0, A)).toEqual({ one: 0, two: Cmd.primary });
  });
});

describe('one player with two pads: only the one driving the hero is missed', () => {
  it('the pad left for another before its first press in the fight is spare', () => {
    menus(MENU).press(0, DOWN);
    const f = fight();
    f.checkPads();
    tapInFight(f, 1, A);
    tapInFight(f, 1, A);
    unplugged(0);
    expect(f.toggles()).toBe(0);
    unplugged(1);
    expect(f.toggles()).toBe(1);
  });

  it('one press on a second pad may be a bump: Player 1\'s pulled before they press anything still pauses', () => {
    menus(MENU).press(0, DOWN);
    const f = fight();
    f.checkPads();
    tapInFight(f, 1, A);
    unplugged(0);
    expect(f.toggles()).toBe(1);
  });

  it('a bump beside a keyboard player: the pad they left in the menus is not missed', () => {
    menus(MENU).press(0, DOWN);
    const f = fight();
    f.checkPads();
    keyInFight(f);
    tapInFight(f, 1, A);
    unplugged(0);
    expect(f.toggles()).toBe(0);
  });

  it('so is a pad that had the seat until Player 1\'s own took it back', () => {
    menus(MENU).press(0, DOWN);
    const f = fight();
    f.checkPads();
    tapInFight(f, 1, A);
    tapInFight(f, 0, A);
    unplugged(1);
    expect(f.toggles()).toBe(0);
    unplugged(0);
    expect(f.toggles()).toBe(1);
  });
});

describe('a seat taken by a press Player 1 did not make', () => {
  it('a second pad bumped before their first press: their own pad takes the seat back', () => {
    menus(MENU).press(0, DOWN);
    const f = fight();
    tapInFight(f, 1, A);
    expect(tapInFight(f, 0, A).one & Cmd.primary).toBe(Cmd.primary);
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(0);
  });

  it('a stick drifting on a second pad takes no seat in the fight', () => {
    const f = fight();
    push(1, -1);
    f.keyboard.pollPad();
    push(0, 1);
    expect(sees(f.keyboard) & (Cmd.left | Cmd.right)).toBe(Cmd.right);
  });

  it('a stick drifting on a second pad takes no seat in the menus', () => {
    const m = menus(MENU);
    m.press(0, DOWN);
    if (rig.pads[1]) rig.pads[1].axes = [0, 1, 0, 0];
    m.press(0, 2);
    m.press(0, 2);
    expect(m.focused()).toBe('one');
  });

  it('a friend touches a pad before Player 1\'s first key: the key takes the seat back and their Start joins', () => {
    const f = fight();
    const root = join();
    tapInFight(f, 1, A);
    keyInFight(f);
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(0);
    unplugged(1);
    startInFight(f, 1);
    expect(f.toggles()).toBe(0);
    expect(picking(root())).toBe(true);
  });

  it('a pad that slept and comes back under its old number is taken up again', () => {
    menus(MENU).press(1, DOWN);
    rig.pads = [rig.pads[0] ?? null, null];
    const f = fight();
    rig.pads = [rig.pads[0] ?? null, fakePad(1)];
    f.keyboard.pollPad();
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(Cmd.primary);
  });

  it('the same with a friend to join: the pad known as Player 1\'s is taken up again', () => {
    menus(MENU).press(1, DOWN);
    rig.pads = [rig.pads[0] ?? null, null];
    const f = fight();
    join();
    rig.pads = [rig.pads[0] ?? null, fakePad(1)];
    f.keyboard.pollPad();
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(Cmd.primary);
  });

  it('a friend touches a pad and presses Start before Player 1 does anything: they join', () => {
    const f = fight();
    const root = join();
    tapInFight(f, 1, A);
    startInFight(f, 1);
    expect(f.toggles()).toBe(0);
    expect(picking(root())).toBe(true);
  });

  it('under a join offer the first pad takes the seat back, and its Start pauses', () => {
    const f = fight();
    const root = join();
    tapInFight(f, 1, A);
    expect(tapInFight(f, 0, A).one & Cmd.primary).toBe(Cmd.primary);
    startInFight(f, 0);
    expect(f.toggles()).toBe(1);
    expect(picking(root())).toBe(false);
  });

  it('that friend picks a hero while Player 1 has the first pad; leaving the pick returns the seat', () => {
    const f = fight();
    const root = join();
    tapInFight(f, 1, A);
    startInFight(f, 1);
    expect(tapInFight(f, 0, A).one & Cmd.primary).toBe(Cmd.primary);
    expect(picking(root())).toBe(true);
  });

  it('a friend who joins with a lent pad leaves Player 1 marked as not on a pad', () => {
    const f = fight();
    const root = join();
    tapInFight(f, 1, A);
    startInFight(f, 1);
    root().querySelector('button')?.click();
    expect([cameByPad(0), cameByPad(1)]).toEqual([false, true]);
  });

  it('a lent pad is forgotten with the offer: a key moves no seat in a two-player fight', () => {
    const f = fight();
    join();
    tapInFight(f, 1, A);
    teardown();
    const two = fight('local2');
    keyInFight(two);
    const out = tapInFight(two, 1, A);
    expect([out.one & Cmd.primary, out.two]).toEqual([Cmd.primary, 0]);
  });

  it('leaving that pick returns the seat to the pad', () => {
    const f = fight();
    const root = join();
    tapInFight(f, 1, A);
    startInFight(f, 1);
    expect(picking(root())).toBe(true);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    expect(picking(root())).toBe(false);
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(Cmd.primary);
  });
});

describe('a join offer and a second pad bumped in the menus', () => {
  it('once the first pad has been played, the pad the menus last saw cannot take the seat back', () => {
    const m = menus(MENU);
    m.press(0, DOWN);
    m.press(1, DOWN);
    const f = fight();
    join();
    expect(tapInFight(f, 0, A).one & Cmd.primary).toBe(Cmd.primary);
    expect(tapInFight(f, 0, A).one & Cmd.primary).toBe(Cmd.primary);
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(0);
    expect(tapInFight(f, 0, A).one & Cmd.primary).toBe(Cmd.primary);
  });
});

describe('a button already down when a pad is first read', () => {
  it('a stuck Start on the second pad does not pause when Player 1 takes that pad up', () => {
    hold(1, START, true);
    const f = fight();
    expect(tapInFight(f, 1, A).one).toBe(Cmd.primary);
    expect(tapInFight(f, 1, A).one).toBe(Cmd.primary);
    expect(f.toggles()).toBe(0);
    hold(1, START, false);
    f.keyboard.pollPad();
    tapInFight(f, 1, START);
    expect(f.toggles()).toBe(1);
  });

  it('a button held on the second pad does nothing for Player 1 until let go', () => {
    hold(1, X, true);
    const f = fight();
    expect(tapInFight(f, 1, A).one).toBe(Cmd.primary);
    hold(1, X, false);
    f.keyboard.pollPad();
    expect(tapInFight(f, 1, X).one).not.toBe(0);
  });

  it('the same for the pad the fight starts on', () => {
    hold(0, A, true);
    const f = fight();
    expect(sees(f.keyboard)).toBe(0);
    hold(0, A, false);
    f.keyboard.pollPad();
    expect(tapInFight(f, 0, A).one).toBe(Cmd.primary);
  });
});

describe('what is held on a pad when the fight starts', () => {
  it('a d-pad direction moves the hero at once', () => {
    hold(0, RIGHT, true);
    const f = fight();
    expect(sees(f.keyboard)).toBe(Cmd.right);
  });

  it('Start, X and a shoulder button count as nothing until let go', () => {
    const held = [START, X, RB];
    for (const button of held) hold(0, button, true);
    const f = fight();
    expect([sees(f.keyboard), f.toggles()]).toEqual([0, 0]);
    for (const button of held) hold(0, button, false);
    f.keyboard.pollPad();
    expect(tapInFight(f, 0, X).one).not.toBe(0);
    expect(tapInFight(f, 0, RB).one & Cmd.dash).toBe(Cmd.dash);
    startInFight(f, 0);
    expect(f.toggles()).toBe(1);
  });
});

describe('a second pad first seen with Start down', () => {
  // Browsers list a pad only once a button on it is pressed, so a friend's first Start looks like one already held.
  it('opens the hero picker on that press', () => {
    menuKey();
    rig.pads = [fakePad(0)];
    const root = join();
    frame();
    rig.pads = [fakePad(0), fakePad(1)];
    hold(1, START, true);
    frame();
    expect(picking(root())).toBe(true);
  });
});
