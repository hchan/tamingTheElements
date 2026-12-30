// @vitest-environment happy-dom
/**
 * Two friends on one computer: the second one joins with Start on a gamepad Player 1 is not using, picks a hero with that pad,
 * and keeps it in the fight that follows. Start on the only pad of a player with no keyboard sign is that player's pause.
 * The join screen and the fight's input are the real ones; only the views are faked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cmd, type ObservationView, type RenderView, type SimWorld } from '@core/index';
import { resetPadUsed, notePadUsed } from '../platform/input/pad-used';
import { setBindings, DEFAULT_BINDINGS } from '../platform/input/bindings';
import { createPadNav, installPadNav } from '@ui/pad-nav';
import { create as createPickerInput } from '@ui/screens/pick-input';
import { PAD_DEADZONE_DEFAULT, setPadDeadzone, setPadOverrides } from '../platform/input/pad-bindings';
import { DEFAULT_PICK } from './arcade-pick';
import { JOIN_IN_ID, mountJoinIn, type JoinInPlace } from './join-in-screen';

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

const { mountArenaInput } = await import('../scenes/arena-input');

const A = 0;
const B = 1;
const START = 9;
const RIGHT = 15;

interface FakePad { index: number; id: string; connected: boolean; axes: number[]; buttons: { pressed: boolean; value: number }[] }
const fakePad = (index: number): FakePad => ({ index, id: `pad ${String(index)}`, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
let pads: FakePad[] = [];
const hold = (n: number, button: number, on: boolean): void => {
  const b = pads[n]?.buttons[button];
  if (!b) throw new Error('no such button');
  b.pressed = on;
  b.value = on ? 1 : 0;
};
const frame = (): void => { vi.advanceTimersByTime(20); };
const tap = (n: number, button: number): void => {
  hold(n, button, true);
  frame();
  hold(n, button, false);
  frame();
};

/** A key pressed in the menus, heard the way the app hears it. */
function menuKey(key = 'Tab', target: HTMLElement = document.body): void {
  const off = installPadNav(document);
  target.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true }));
  off();
}

const heroes = [DEFAULT_PICK.player, DEFAULT_PICK.enemy] as const;
const cleanups: (() => void)[] = [];

function join(place: JoinInPlace = 'fight'): { onJoin: ReturnType<typeof vi.fn>; root: () => HTMLElement; off: () => void } {
  const host = document.createElement('div');
  document.body.append(host);
  const onJoin = vi.fn();
  const off = mountJoinIn(host, heroes, (h) => h, onJoin, place);
  cleanups.push(() => { off(); host.remove(); });
  return { onJoin, off, root: () => host.querySelector<HTMLElement>(`#${JOIN_IN_ID}`) ?? document.createElement('div') };
}

function fight(local2: boolean): ReturnType<typeof mountArenaInput> & { toggles: () => number } {
  let toggles = 0;
  const offs: (() => void)[] = [];
  const input = mountArenaInput({
    scene: {} as never,
    launch: (local2 ? { local2: true } : {}) as never,
    world: { state: { arcade: new Int32Array(1), world: [0] } } as unknown as SimWorld,
    view: { actionBar: () => ({ tick: 0 }) } as unknown as RenderView,
    arcade: true, online: false,
    swapNotice: () => undefined, audio: () => undefined, togglePause: () => { toggles++; }, cheat: () => undefined,
    clicks: [], cleanups: offs,
  });
  cleanups.push(() => { for (const off of offs.splice(0)) off(); });
  // The first frame's reading, before anything is pressed: what is down then counts as nothing until let go.
  input.keyboard.pollPad();
  input.second?.pollPad();
  return { ...input, toggles: () => toggles };
}

const sees = (agent: { observe(v: ObservationView): number } | undefined): number => agent?.observe({} as ObservationView) ?? -1;

beforeEach(() => {
  vi.useFakeTimers();
  pads = [];
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
  resetPadUsed();
  setPadOverrides({});
  setPadDeadzone(PAD_DEADZONE_DEFAULT);
  setBindings(DEFAULT_BINDINGS);
});
afterEach(() => {
  for (const off of cleanups.splice(0).reverse()) off();
  vi.useRealTimers();
});

describe('the prompt names the gamepad when one can join', () => {
  it('keyboard Player 1: any pad', () => {
    menuKey();
    const s = join();
    expect(s.root().textContent).toBe('Press to join in (J)');
    pads = [fakePad(0)];
    frame();
    expect(s.root().textContent).toBe('Press to join in (J, or Start on a gamepad)');
    pads = [];
    frame();
    expect(s.root().textContent).toBe('Press to join in (J)');
  });

  it('pad Player 1: only a second pad', () => {
    pads = [fakePad(0)];
    notePadUsed();
    const s = join();
    frame();
    expect(s.root().textContent).toBe('Press to join in (J)');
    pads = [fakePad(0), fakePad(1)];
    frame();
    expect(s.root().textContent).toBe('Press to join in (J, or Start on a second gamepad)');
  });
});

describe('joining by gamepad', () => {
  it('Start on the only pad of a keyboard Player 1 opens the picker without pausing, and the pad stays Player 2\'s', () => {
    menuKey();
    pads = [fakePad(0)];
    const s = join();
    const one = fight(false);
    one.keyboard.pollPad();
    hold(0, START, true);
    one.keyboard.pollPad();
    expect(one.toggles()).toBe(0);
    frame();
    expect(s.root().textContent).toContain('Pick your hero');
    // The menu pad: menu pad navigation drives the picker, switched on by the dialog marks.
    expect(s.root().getAttribute('aria-modal')).toBe('true');
    hold(0, START, false);
    // While the friend picks, their pad is not Player 1's.
    hold(0, A, true);
    expect(sees(one.keyboard) & Cmd.primary).toBe(0);
    hold(0, A, false);
    s.root().querySelectorAll('button')[1]?.click();
    expect(s.onJoin).toHaveBeenCalledWith(DEFAULT_PICK.enemy);
    for (const off of cleanups.splice(0).reverse()) off();
    const duel = fight(true);
    hold(0, A, true);
    expect(sees(duel.second) & Cmd.primary).toBe(Cmd.primary);
    expect(sees(duel.keyboard) & Cmd.primary).toBe(0);
  });

  it('a second pad picks with its own stick and buttons, and pad Player 1\'s pad does nothing to the picker', () => {
    pads = [fakePad(0), fakePad(1)];
    notePadUsed();
    const s = join();
    fight(false);
    tap(0, START);
    expect(s.root().textContent).toContain('Press to join in');
    hold(1, START, true);
    frame();
    hold(1, START, false);
    frame();
    expect(s.root().textContent).toContain('Pick your hero');
    // Not the menu pad: menu pad navigation stays off, so Player 1's pad cannot choose.
    expect(s.root().getAttribute('aria-modal')).toBeNull();
    tap(0, A);
    expect(s.onJoin).not.toHaveBeenCalled();
    tap(1, RIGHT);
    expect(document.activeElement).toBe(s.root().querySelectorAll('button')[1]);
    tap(1, A);
    expect(s.onJoin).toHaveBeenCalledWith(DEFAULT_PICK.enemy);
    for (const off of cleanups.splice(0).reverse()) off();
    const duel = fight(true);
    hold(1, A, true);
    expect(sees(duel.second) & Cmd.primary).toBe(Cmd.primary);
    expect(sees(duel.keyboard) & Cmd.primary).toBe(0);
    hold(1, A, false);
    hold(0, B, true);
    expect(sees(duel.keyboard) & Cmd.secondary).toBe(Cmd.secondary);
  });

  it('B cancels and Start opens again', () => {
    pads = [fakePad(0), fakePad(1)];
    notePadUsed();
    const s = join();
    tap(1, START);
    tap(1, B);
    expect(s.root().textContent).toContain('Press to join in');
    tap(1, START);
    expect(s.root().textContent).toContain('Pick your hero');
  });

  it('a drift inside the Settings deadzone does not move the picker, and a full push does', () => {
    pads = [fakePad(0), fakePad(1)];
    notePadUsed();
    const s = join();
    tap(1, START);
    const [one, two] = s.root().querySelectorAll('button');
    expect(document.activeElement).toBe(one);
    const axes = pads[1]?.axes ?? [];
    setPadDeadzone(0.8);
    axes[0] = 0.7;
    frame();
    expect(document.activeElement).toBe(one);
    axes[0] = 1;
    frame();
    expect(document.activeElement).toBe(two);
  });

  it('a pad Player 1 has played with in this fight never joins: Start keeps pausing', () => {
    pads = [fakePad(0)];
    const s = join();
    const one = fight(false);
    hold(0, A, true);
    one.keyboard.pollPad();
    hold(0, A, false);
    one.keyboard.pollPad();
    hold(0, START, true);
    one.keyboard.pollPad();
    frame();
    expect(one.toggles()).toBe(1);
    expect(s.root().textContent).not.toContain('Pick your hero');
  });

  it('a Start already held when the offer opens is not a press', () => {
    menuKey();
    pads = [fakePad(0)];
    hold(0, START, true);
    const s = join();
    frame();
    frame();
    expect(s.root().textContent).not.toContain('Pick your hero');
  });

  it('menu pad navigation really drives the picker from the only pad, and is off again once it closes', () => {
    menuKey();
    pads = [fakePad(0)];
    const s = join();
    const nav = createPadNav(document);
    let now = 0;
    const both = (): void => {
      nav((now += 20));
      frame();
    };
    const press = (button: number): void => {
      hold(0, button, true);
      both();
      hold(0, button, false);
      both();
      both();
    };
    both();
    press(START);
    expect(document.activeElement).toBe(s.root().querySelectorAll('button')[0]);
    press(B);
    expect(s.root().textContent).toContain('Press to join in');
    expect(s.root().getAttribute('aria-modal')).toBeNull();
    press(START);
    press(RIGHT);
    press(A);
    expect(s.onJoin).toHaveBeenCalledWith(DEFAULT_PICK.enemy);
  });

  it('a new hero pick forgets the joined pad', () => {
    menuKey();
    pads = [fakePad(0)];
    const s = join();
    tap(0, START);
    s.root().querySelectorAll('button')[0]?.click();
    for (const off of cleanups.splice(0).reverse()) off();
    createPickerInput({ move: vi.fn(), pick: vi.fn(), cancel: vi.fn(), random: vi.fn(), fight: vi.fn(), escape: vi.fn() })();
    const duel = fight(true);
    hold(0, A, true);
    expect(sees(duel.keyboard) & Cmd.primary).toBe(Cmd.primary);
    expect(sees(duel.second) & Cmd.primary).toBe(0);
  });

  it('joining by key afterwards leaves the pads to the usual seats', () => {
    pads = [fakePad(0)];
    const s = join();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' }));
    s.root().querySelectorAll('button')[0]?.click();
    for (const off of cleanups.splice(0).reverse()) off();
    const duel = fight(true);
    hold(0, A, true);
    expect(sees(duel.keyboard) & Cmd.primary).toBe(Cmd.primary);
    expect(sees(duel.second) & Cmd.primary).toBe(0);
  });
});

describe('the joining pad unplugged while the friend picks', () => {
  it.each([
    ['a second pad beside a pad Player 1', 1],
    ['the only pad beside a keyboard Player 1', 0],
  ])('closes the picker and offers to join again: %s', (_, n) => {
    if (n === 0) menuKey();
    else notePadUsed();
    pads = n === 0 ? [fakePad(0)] : [fakePad(0), fakePad(1)];
    const s = join();
    tap(n, START);
    expect(s.root().textContent).toContain('Pick your hero');
    pads = pads.filter((p) => p.index !== n);
    frame();
    expect(s.root().textContent).toContain('Press to join in');
    expect(s.root().getAttribute('aria-modal')).toBeNull();
    pads.push(fakePad(n));
    frame();
    tap(pads.length - 1, START);
    expect(s.root().textContent).toContain('Pick your hero');
  });
});

describe('the joining pad unplugged under the pause screen', () => {
  it('closes the second pad\'s picker once the pause screen has gone, not under it', () => {
    notePadUsed();
    pads = [fakePad(0), fakePad(1)];
    const s = join();
    tap(1, START);
    const paused = document.createElement('div');
    paused.setAttribute('aria-modal', 'true');
    document.body.append(paused);
    cleanups.push(() => { paused.remove(); });
    pads = [fakePad(0)];
    frame();
    expect(s.root().textContent).toContain('Pick your hero');
    paused.remove();
    frame();
    expect(s.root().textContent).toContain('Press to join in');
  });
});

describe('a player who has used only the mouse', () => {
  it('pauses with Start on the only pad, and is not told the pad can join', () => {
    const s = join();
    const one = fight(false);
    pads = [fakePad(0)];
    one.keyboard.pollPad();
    hold(0, START, true);
    frame();
    one.keyboard.pollPad();
    frame();
    expect(one.toggles()).toBe(1);
    expect(s.root().textContent).toBe('Press to join in (J)');
  });

  it('Escape and typing in a name field are not playing by keyboard', () => {
    const field = document.createElement('input');
    document.body.append(field);
    cleanups.push(() => { field.remove(); });
    menuKey('Escape');
    menuKey('a', field);
    pads = [fakePad(0)];
    const s = join();
    frame();
    expect(s.root().textContent).toBe('Press to join in (J)');
  });
});

describe('a keyboard Player 1 who has pressed no key yet in the fight', () => {
  const sessionByKeys = (): { s: ReturnType<typeof join>; one: ReturnType<typeof fight> } => {
    menuKey();
    pads = [fakePad(0)];
    const s = join();
    return { s, one: fight(false) };
  };
  const press = (one: ReturnType<typeof fight>, button: number): void => {
    hold(0, button, true);
    one.keyboard.pollPad();
    frame();
    hold(0, button, false);
    one.keyboard.pollPad();
    frame();
  };

  it('keeps the join for a friend whose first presses are not Start', () => {
    const { s, one } = sessionByKeys();
    press(one, A);
    press(one, B);
    expect(s.root().textContent).toBe('Press to join in (J, or Start on a gamepad)');
    press(one, START);
    expect(one.toggles()).toBe(0);
    expect(s.root().textContent).toContain('Pick your hero');
  });

  it('switches to the pad by playing with it: it drives the hero at once, and Start pauses', () => {
    const { s, one } = sessionByKeys();
    hold(0, A, true);
    expect(sees(one.keyboard) & Cmd.primary).toBe(Cmd.primary);
    hold(0, A, false);
    one.keyboard.pollPad();
    press(one, B);
    press(one, A);
    press(one, START);
    expect(one.toggles()).toBe(1);
    expect(s.root().textContent).not.toContain('Pick your hero');
  });

  it('a pad used in the menus since the last key is Player 1\'s', () => {
    menuKey();
    pads = [fakePad(0)];
    const nav = createPadNav(document);
    nav(20);
    hold(0, RIGHT, true);
    nav(40);
    hold(0, RIGHT, false);
    const s = join();
    const one = fight(false);
    one.keyboard.pollPad();
    press(one, START);
    expect(one.toggles()).toBe(1);
    expect(s.root().textContent).not.toContain('Pick your hero');
  });
});

describe('a friend holding the only pad beside a keyboard Player 1', () => {
  const key = (type: 'keydown' | 'keyup', code: string): void => {
    window.dispatchEvent(new KeyboardEvent(type, { key: code, code, bubbles: true }));
  };
  const tapKey = (code: string): void => {
    key('keydown', code);
    key('keyup', code);
  };
  const start = (byKeys = true): { s: ReturnType<typeof join>; one: ReturnType<typeof fight> } => {
    if (byKeys) menuKey();
    pads = [fakePad(0)];
    const s = join();
    return { s, one: fight(false) };
  };
  const press = (one: ReturnType<typeof fight>, button: number): void => {
    hold(0, button, true);
    one.keyboard.pollPad();
    frame();
    hold(0, button, false);
    one.keyboard.pollPad();
    frame();
  };
  const stickRight = (): void => {
    const p = pads[0];
    if (p) p.axes[0] = 1;
  };

  it('does not move the hero while a Player 1 key is held, however long', () => {
    const { one } = start();
    key('keydown', 'KeyA');
    vi.advanceTimersByTime(5000);
    hold(0, A, true);
    stickRight();
    expect(sees(one.keyboard)).toBe(Cmd.left);
    key('keyup', 'KeyA');
  });

  it('does not move the hero between Player 1\'s key presses, and does once the keys have rested', () => {
    const { one } = start();
    tapKey('KeyA');
    sees(one.keyboard);
    vi.advanceTimersByTime(900);
    hold(0, A, true);
    stickRight();
    expect(sees(one.keyboard)).toBe(0);
    vi.advanceTimersByTime(200);
    expect(sees(one.keyboard)).toBe(Cmd.primary | Cmd.right);
  });

  it('still joins with Start after other buttons pressed between Player 1\'s keys', () => {
    const { s, one } = start();
    for (const button of [A, B, A, B]) {
      tapKey('KeyA');
      press(one, button);
    }
    press(one, START);
    expect(one.toggles()).toBe(0);
    expect(s.root().textContent).toContain('Pick your hero');
  });

  it('a key that is not Player 1\'s leaves the pad alone', () => {
    const { one } = start();
    key('keydown', 'ShiftLeft');
    hold(0, A, true);
    expect(sees(one.keyboard)).toBe(Cmd.primary);
    key('keyup', 'ShiftLeft');
  });

  it('a Player 1 who switches to the pad after playing by keys pauses with Start', () => {
    const { s, one } = start();
    tapKey('KeyA');
    vi.advanceTimersByTime(1100);
    press(one, A);
    press(one, B);
    press(one, A);
    press(one, START);
    expect(one.toggles()).toBe(1);
    expect(s.root().textContent).not.toContain('Pick your hero');
  });

  it('the next key hands the Start back to a friend', () => {
    const { s, one } = start();
    press(one, A);
    press(one, B);
    press(one, A);
    tapKey('KeyA');
    vi.advanceTimersByTime(1100);
    press(one, START);
    expect(one.toggles()).toBe(0);
    expect(s.root().textContent).toContain('Pick your hero');
  });

  it('never holds back a Player 1 who came by pad, whatever key is touched', () => {
    notePadUsed();
    const { one } = start(false);
    press(one, A);
    key('keydown', 'KeyA');
    hold(0, A, true);
    expect(sees(one.keyboard) & Cmd.primary).toBe(Cmd.primary);
    key('keyup', 'KeyA');
  });

  it('never holds the pad back in a fight nobody can join', () => {
    menuKey();
    pads = [fakePad(0)];
    const one = fight(false);
    key('keydown', 'KeyA');
    hold(0, A, true);
    expect(sees(one.keyboard)).toBe(Cmd.left | Cmd.primary);
    key('keyup', 'KeyA');
  });
});
