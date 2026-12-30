// @vitest-environment happy-dom
/** The second friend's pad unplugged while they pick (the rest of joining by pad: join-in-pad.dom.test.ts). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetPadUsed, notePadUsed } from '../platform/input/pad-used';
import { setBindings, DEFAULT_BINDINGS } from '../platform/input/bindings';
import { installPadNav } from '@ui/pad-nav';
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

const START = 9;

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
