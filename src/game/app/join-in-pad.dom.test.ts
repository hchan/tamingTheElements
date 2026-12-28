// @vitest-environment happy-dom
/**
 * Two friends on one computer: the second one joins with Start on a gamepad Player 1 is not using, picks a hero with that pad,
 * and keeps it in the fight that follows. The join screen and the fight's input are the real ones; only the views are faked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cmd, type ObservationView, type RenderView, type SimWorld } from '@core/index';
import { resetPadUsed, notePadUsed } from '../platform/input/pad-used';
import { setBindings, DEFAULT_BINDINGS } from '../platform/input/bindings';
import { createPadNav } from '@ui/pad-nav';
import { create as createPickerInput } from '@ui/screens/pick-input';
import { setPadOverrides } from '../platform/input/pad-bindings';
import { DEFAULT_PICK } from './arcade-pick';
import { JOIN_IN_ID, mountJoinIn, type JoinInPlace } from './join-in-screen';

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
  return { ...input, toggles: () => toggles };
}

const sees = (agent: { observe(v: ObservationView): number } | undefined): number => agent?.observe({} as ObservationView) ?? -1;

beforeEach(() => {
  vi.useFakeTimers();
  pads = [];
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
  resetPadUsed();
  setPadOverrides({});
  setBindings(DEFAULT_BINDINGS);
});
afterEach(() => {
  for (const off of cleanups.splice(0).reverse()) off();
  vi.useRealTimers();
});

describe('the prompt names the gamepad when one can join', () => {
  it('keyboard Player 1: any pad', () => {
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
    pads = [fakePad(0)];
    hold(0, START, true);
    const s = join();
    frame();
    frame();
    expect(s.root().textContent).not.toContain('Pick your hero');
  });

  it('menu pad navigation really drives the picker from the only pad, and is off again once it closes', () => {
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
