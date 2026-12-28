// @vitest-environment happy-dom
/**
 * A computer may list an idle device first (a spare pad, a wheel, a virtual pad). A person playing alone uses whichever pad
 * they press: in menus and in one-player fights it becomes Player 1's. Seats of two players never move on a button.
 * The menu keys, the join screen and the fight's input are the real ones; only the views are faked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cmd, type ObservationView, type RenderView, type SimWorld } from '@core/index';
import { createPadNav, installPadNav } from '@ui/pad-nav';
import { create as createPickerInput, type PickInputHandlers } from '@ui/screens/pick-input';
import { DEFAULT_BINDINGS, setBindings } from '../platform/input/bindings';
import { setPadOverrides } from '../platform/input/pad-bindings';
import { claimPad } from '../platform/input/pad-owner';
import { firstPad } from '../platform/input/pad-select';
import { cameByPad, forgetJoinedPad } from '../platform/input/pad-join';
import { resetPadUsed } from '../platform/input/pad-used';
import { DEFAULT_PICK } from './arcade-pick';
import { resultsScreenView } from './arcade-results-view';
import type { ArcadeResult } from './arcade-setup';
import { JOIN_IN_ID, mountJoinIn } from './join-in-screen';
import { createPadLeave } from './online-pad-leave';

vi.mock('../hud/action-bar-view', () => ({ ActionBarView: function () { /* none */ } }));
vi.mock('../a11y/pause-dialog', () => ({ createPauseDialog: () => ({ destroy: () => undefined, isOpen: false }) }));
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

const { mountArenaInput } = await import('../scenes/arena-input');

const A = 0;
const START = 9;
const DOWN = 13;
const RIGHT = 15;

interface FakePad { index: number; id: string; connected: boolean; axes: number[]; buttons: { pressed: boolean; value: number }[] }
const fakePad = (index: number): FakePad => ({ index, id: `pad ${String(index)}`, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
let pads: (FakePad | null)[] = [];
const hold = (n: number, button: number, on: boolean): void => {
  const b = pads[n]?.buttons[button];
  if (!b) throw new Error('no such button');
  b.pressed = on;
  b.value = on ? 1 : 0;
};
const frame = (): void => { vi.advanceTimersByTime(20); };
const cleanups: (() => void)[] = [];
const teardown = (): void => { for (const off of cleanups.splice(0).reverse()) off(); };

/** The menu keys, polling every frame as in the app. */
function menus(html: string): { press: (pad: number, button: number) => void; focused: () => string } {
  document.body.insertAdjacentHTML('beforeend', html);
  const poll = createPadNav(document);
  let now = 0;
  const tick = (): void => { poll((now += 20)); };
  tick();
  return {
    press: (pad, button) => {
      hold(pad, button, true);
      tick();
      hold(pad, button, false);
      tick();
      tick();
    },
    focused: () => document.activeElement?.id ?? '',
  };
}
const MENU = '<a id="one" href="#a">One</a><button id="two">Two</button><button id="three">Three</button>';

function fight(mode: 'solo' | 'local2' | 'online' = 'solo'): ReturnType<typeof mountArenaInput> & { toggles: () => number } {
  let toggles = 0;
  const offs: (() => void)[] = [];
  const input = mountArenaInput({
    scene: {} as never,
    launch: (mode === 'local2' ? { local2: true } : {}) as never,
    world: { state: { arcade: new Int32Array(1), world: [0] } } as unknown as SimWorld,
    view: { actionBar: () => ({ tick: 0 }) } as unknown as RenderView,
    arcade: true, online: mode === 'online',
    swapNotice: () => undefined, audio: () => undefined, togglePause: () => { toggles++; }, cheat: () => undefined,
    clicks: [], cleanups: offs,
  });
  cleanups.push(() => { for (const off of offs.splice(0)) off(); });
  input.keyboard.pollPad();
  input.second?.pollPad();
  return { ...input, toggles: () => toggles };
}
const sees = (agent: { observe(v: ObservationView): number } | undefined): number => agent?.observe({} as ObservationView) ?? -1;
/** Holds a button through one fight frame and says what Player 1's (or 2's) command was, then lets go. */
function tapInFight(f: ReturnType<typeof fight>, pad: number, button: number): { one: number; two: number } {
  hold(pad, button, true);
  f.keyboard.pollPad();
  f.second?.pollPad();
  const out = { one: sees(f.keyboard), two: sees(f.second) };
  hold(pad, button, false);
  f.keyboard.pollPad();
  f.second?.pollPad();
  frame();
  return out;
}

/** The fight's "a friend may join" offer. */
function join(): () => HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  const off = mountJoinIn(host, [DEFAULT_PICK.player, DEFAULT_PICK.enemy], (h) => h, vi.fn(), 'fight');
  cleanups.push(() => { off(); host.remove(); });
  return () => host.querySelector<HTMLElement>(`#${JOIN_IN_ID}`) ?? document.createElement('div');
}
function menuKey(): void {
  const off = installPadNav(document);
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', bubbles: true }));
  off();
}
const picking = (root: HTMLElement): boolean => root.textContent.includes('Pick your hero');

/** A Player 1 key pressed and let go in the fight, then long enough for the keys to be idle. */
function keyInFight(f: ReturnType<typeof fight>): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd' }));
  f.keyboard.pollPad();
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd' }));
  vi.advanceTimersByTime(1100);
}
/** Presses Start on a pad for one fight frame, the join screen's included, and lets go. */
function startInFight(f: ReturnType<typeof fight>, pad: number): void {
  hold(pad, START, true);
  f.keyboard.pollPad();
  frame();
  hold(pad, START, false);
  f.keyboard.pollPad();
  frame();
}
const push = (n: number, x: number): void => {
  const p = pads[n];
  if (p) p.axes = [x, 0, 0, 0];
};
const unplugged = (index: number): void => {
  window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: { index } }));
};

beforeEach(() => {
  vi.useFakeTimers();
  pads = [fakePad(0), fakePad(1)];
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
  resetPadUsed();
  forgetJoinedPad();
  setPadOverrides({});
  setBindings(DEFAULT_BINDINGS);
});
afterEach(() => {
  teardown();
  vi.useRealTimers();
  document.body.replaceChildren();
});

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
    const wheel = pads[0];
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
    pads = [null, pads[1] ?? null];
    f.keyboard.pollPad();
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(0);
    pads = [fakePad(0), pads[1] ?? null];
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
    pads = [null, pads[1] ?? null];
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
    if (pads[1]) pads[1].axes = [0, 1, 0, 0];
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
    pads = [pads[0] ?? null, null];
    const f = fight();
    pads = [pads[0] ?? null, fakePad(1)];
    f.keyboard.pollPad();
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(Cmd.primary);
  });

  it('the same with a friend to join: the pad known as Player 1\'s is taken up again', () => {
    menus(MENU).press(1, DOWN);
    pads = [pads[0] ?? null, null];
    const f = fight();
    join();
    pads = [pads[0] ?? null, fakePad(1)];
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
  it('the first pad can still take the unused seat, and the pad the menus knew takes it back for good', () => {
    const m = menus(MENU);
    m.press(0, DOWN);
    m.press(1, DOWN);
    const f = fight();
    join();
    expect(tapInFight(f, 0, A).one & Cmd.primary).toBe(Cmd.primary);
    expect(tapInFight(f, 1, A).one & Cmd.primary).toBe(Cmd.primary);
    expect(tapInFight(f, 0, A).one & Cmd.primary).toBe(0);
  });
});
