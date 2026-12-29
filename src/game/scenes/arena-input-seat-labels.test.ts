/**
 * The action bar boxes name the device each player is using: pad buttons for a pad player (as bound), keys for a keyboard
 * player, and each of two players at one screen keeps their own. Real keyboard agents, real pad reading; only the views are faked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Cmd, type RenderView, type SimWorld } from '@core/index';
import type { KeyLabels } from '../hud/action-bar';
import { CLEANSE_LABEL, TRAP_LABEL } from '../hud/action-bar-layout';
import type { KeyboardAgent } from '../input/keyboard-agent';
import { setPadOverrides } from '../platform/input/pad-bindings';
import { notePadUsed, resetPadUsed } from '../platform/input/pad-used';

const bars: { team: number; labels: () => KeyLabels }[] = [];

vi.mock('../hud/action-bar-view', () => ({
  ActionBarView: function (_s: unknown, _v: unknown, _e: unknown, team: number, labels: () => KeyLabels) { bars.push({ team, labels }); },
}));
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

const keys = new EventTarget();
vi.stubGlobal('window', Object.assign(keys, { location: { search: '' } }));

interface FakePad { index: number; connected: boolean; axes: number[]; buttons: { pressed: boolean; value: number }[] }
const fakePad = (index: number): FakePad => ({ index, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
let pads: FakePad[] = [];
vi.stubGlobal('navigator', { getGamepads: () => pads });

const { mountArenaInput } = await import('./arena-input');

const cleanups: (() => void)[] = [];
function mount(local2: boolean): { one: KeyboardAgent; two: KeyboardAgent | undefined; label: (team: number, box: number) => string | undefined } {
  for (const off of cleanups.splice(0)) off();
  bars.length = 0;
  const input = mountArenaInput({
    scene: {} as never,
    launch: (local2 ? { local2: true } : {}) as never,
    world: { state: { arcade: new Int32Array(1), world: [0] } } as unknown as SimWorld,
    view: { actionBar: () => ({ tick: 0 }) } as unknown as RenderView,
    arcade: true, online: false,
    swapNotice: () => undefined, audio: () => undefined, togglePause: () => undefined, cheat: () => undefined,
    clicks: [], cleanups,
  });
  return { one: input.keyboard, two: input.second, label: (team, box) => bars.find((b) => b.team === team)?.labels()[box] };
}

const key = (code: string): void => {
  keys.dispatchEvent(Object.assign(new Event('keydown'), { code, repeat: false, shiftKey: false, ctrlKey: false }));
  keys.dispatchEvent(Object.assign(new Event('keyup'), { code, repeat: false, shiftKey: false, ctrlKey: false }));
};
/** One press of a pad button, read once by the fight's input (as `pollPad` does every frame). */
const press = (agent: KeyboardAgent | undefined, n: number, button: number): void => {
  const b = pads[n]?.buttons[button];
  if (!b) throw new Error('no such button');
  agent?.pollPad(); // at rest first: what is down at a pad's first reading counts as nothing
  b.pressed = true;
  agent?.pollPad();
  b.pressed = false;
  agent?.pollPad();
};

beforeEach(() => {
  pads = [];
  resetPadUsed();
  setPadOverrides({});
});

describe('action bar labels follow the device in use', () => {
  it('a keyboard player keeps the keys, even with a pad plugged in and untouched', () => {
    pads = [fakePad(0)];
    const f = mount(false);
    expect(f.label(0, Cmd.primary)).toBe('1');
    expect(f.label(0, Cmd.dash)).toBe('7');
  });

  it('a player who came in by pad reads pad buttons as bound', () => {
    pads = [fakePad(0)];
    notePadUsed(); // pressed something in the menus
    const f = mount(false);
    expect([Cmd.primary, Cmd.secondary, Cmd.dash, Cmd.guard, Cmd.super, Cmd.weather, TRAP_LABEL, CLEANSE_LABEL].map((b) => f.label(0, b)))
      .toEqual(['A', 'B', 'RB', 'LT', 'RT', 'X', 'Y', 'Back']);
    // Arcade's bit 6 is the Trap button's: the Snag box must not add it to its own.
    expect(f.label(0, Cmd.capture)).toBeUndefined();
    // Tag 2 takes the right stick and Tag together: no one button to name.
    expect(f.label(0, Cmd.swap2)).toBeUndefined();
    setPadOverrides({ primary: 1, secondary: 0, swap2: 12, up: 5 });
    expect([Cmd.primary, Cmd.secondary, Cmd.dash].map((b) => f.label(0, b))).toEqual(['B', 'A', 'D↑']);
  });

  it('switches to whichever was used last', () => {
    pads = [fakePad(0)];
    const f = mount(false);
    press(f.one, 0, 0);
    expect(f.label(0, Cmd.primary)).toBe('A');
    key('KeyD');
    expect(f.label(0, Cmd.primary)).toBe('1');
    press(f.one, 0, 0);
    expect(f.label(0, Cmd.primary)).toBe('A');
  });

  it('pad gone: back to keys', () => {
    pads = [fakePad(0)];
    notePadUsed();
    const f = mount(false);
    pads = [];
    expect(f.label(0, Cmd.primary)).toBe('1');
  });

  it('two players at one screen each keep their own', () => {
    pads = [fakePad(0)];
    notePadUsed();
    const f = mount(true);
    expect(f.label(0, Cmd.primary)).toBe('A');
    expect(f.label(1, Cmd.primary)).toBe('U');
    key('KeyI'); // Player 2's key leaves Player 1's pad names alone
    expect(f.label(0, Cmd.primary)).toBe('A');
    pads = [fakePad(0), fakePad(1)];
    press(f.two, 1, 0);
    expect(f.label(1, Cmd.primary)).toBe('A');
    key('KeyW'); // Player 1's key
    expect(f.label(0, Cmd.primary)).toBe('1');
    expect(f.label(1, Cmd.primary)).toBe('A');
  });
});
