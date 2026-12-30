import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RenderView, SimWorld } from '@core/index';
import { togglePause as arenaToggle } from './arena-pause';

/** The pad readers the two players were built with. */
const readers: (() => unknown)[] = [];
/** The "is the pause dialog up" question each player was given (Player 1 only). */
const asks: (() => boolean)[] = [];
/** Buttons held and stick positions per pad index; a pad with neither is idle. */
const buttons = new Map<number, number[]>();
const sticks = new Map<number, number[]>();
/** The buttons each pad's player presses once the fight is up. */
const using = new Map<number, number[]>();
const dialog = { isOpen: false, destroy: (): void => undefined };
/** The `Gamepad.index` slots that hold a pad. */
let plugged = [0, 1, 2];

vi.mock('../hud/action-bar-view', () => ({ ActionBarView: class { readonly shown = true; } }));
vi.mock('../input/keyboard-agent', () => ({
  KeyboardAgent: class {
    constructor(o: { gamepad: () => unknown; dialogOpen?: () => boolean }) {
      readers.push(o.gamepad);
      if (o.dialogOpen) asks.push(o.dialogOpen);
    }
    attach(): () => void { return () => undefined; }
    currentBindings(): object { return {}; }
    holdsKey(): boolean { return false; }
  },
}));
vi.mock('../a11y/pause-dialog', () => ({ createPauseDialog: () => dialog }));
vi.mock('../a11y/announcer', () => ({
  MATCH_START: 'start',
  MATCH_START_ONLINE: 'start-online',
  withHistory: <T>(fn: T): T => fn,
  createLiveRegion: () => ({ speak: () => undefined, destroy: () => undefined }),
  Announcer: class { say(): void { /* none */ } },
  announcerOptionsFor: () => ({}),
}));
vi.mock('../platform/input/bindings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../platform/input/bindings')>();
  return { ...actual, getBindings: () => actual.DEFAULT_BINDINGS };
});
vi.mock('../hud/action-bar', () => ({ labelsFromBindings: () => ({}), shortLabels: () => ({}) }));
vi.mock('../hud/action-bar-pad', () => ({ createSeatLabels: () => ({ usedPad: () => undefined, usedKey: () => undefined, labels: (keys: () => object) => keys() }) }));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));
vi.mock('../platform/test-hook', () => ({ counted: (w: unknown) => w }));
vi.mock('@core/index', () => ({ benchRows: () => [], flagsFromBits: () => ({ yAssist: false }), World: { flags: 0 } }));

const win = Object.assign(new EventTarget(), { location: { search: '' } });
vi.stubGlobal('window', win);
const pad = (index: number): object => ({
  index,
  connected: true,
  axes: sticks.get(index) ?? [0, 0, 0, 0],
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: buttons.get(index)?.includes(i) === true, value: 0 })),
});
vi.stubGlobal('navigator', { getGamepads: () => [0, 1, 2, 3].map((i) => (plugged.includes(i) ? pad(i) : null)) });

const { mountArenaInput } = await import('./arena-input');

/** One frame of the fight: each player reads their pad. */
const poll = (): void => { for (const read of readers) read(); };

function mount(local2: boolean, online = false): { togglePause: ReturnType<typeof vi.fn>; paused: ReturnType<typeof vi.fn>; teardown: () => void } {
  const paused = vi.fn();
  const driver = { isPausedFor: () => false, pause: paused, resume: vi.fn() };
  const togglePause = vi.fn(() => { arenaToggle({ driver, ended: false, online, keyboard: undefined, second: undefined, dialog: undefined }); });
  const cleanups: (() => void)[] = [];
  mountArenaInput({
    scene: {} as never,
    launch: { local2 } as never,
    world: { state: { arcade: new Int32Array(0) } } as unknown as SimWorld,
    view: {} as RenderView, arcade: false, online,
    swapNotice: () => undefined, audio: () => undefined, togglePause, cheat: () => undefined,
    clicks: [], cleanups,
  });
  // The first reading has the pads at rest: what is down then counts as nothing until let go.
  poll();
  for (const [index, down] of using) buttons.set(index, down);
  poll();
  return { togglePause, paused, teardown: () => { for (const c of cleanups) c(); } };
}

const unplug = (index: number): void => {
  win.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: { index } }));
};

describe('a pad unplugged mid-fight', () => {
  beforeEach(() => {
    readers.length = 0;
    asks.length = 0;
    dialog.isOpen = false;
    plugged = [0, 1, 2];
    buttons.clear();
    sticks.clear();
    using.clear();
    using.set(0, [0]);
    using.set(1, [0]);
  });

  it('pauses when it is Player 1\'s, not when nobody was using it', () => {
    const { togglePause, teardown } = mount(false);
    unplug(1);
    expect(togglePause).not.toHaveBeenCalled();
    unplug(0);
    expect(togglePause).toHaveBeenCalledTimes(1);
    teardown();
  });

  it('pauses for Player 2\'s pad too', () => {
    const { togglePause, teardown } = mount(true);
    unplug(1);
    expect(togglePause).toHaveBeenCalledTimes(1);
    teardown();
  });

  it('ignores a pad the player never touched: an idle one falling asleep leaves a keyboard fight running', () => {
    using.clear();
    sticks.set(0, [0.2, -0.2, 0, 0]); // drift inside the deadzone
    const { togglePause, teardown } = mount(false);
    unplug(0);
    expect(togglePause).not.toHaveBeenCalled();
    teardown();
  });

  it('counts a stick past the deadzone, on either stick, and a press later in the fight', () => {
    using.clear();
    sticks.set(0, [0, 0, 0.9, 0]);
    const { togglePause, teardown } = mount(true);
    unplug(1);
    expect(togglePause).not.toHaveBeenCalled();
    buttons.set(1, [3]);
    poll();
    buttons.clear();
    poll();
    unplug(1);
    unplug(0);
    expect(togglePause).toHaveBeenCalledTimes(2);
    teardown();
  });

  it('does not pause an online match', () => {
    const offline = mount(false);
    unplug(0);
    expect(offline.paused).toHaveBeenCalledTimes(1);
    offline.teardown();
    readers.length = 0;
    const online = mount(false, true);
    unplug(0);
    expect(online.paused).not.toHaveBeenCalled();
    online.teardown();
  });

  it('tells Player 1\'s keys when the pause dialog is up', () => {
    const { teardown } = mount(false);
    expect(asks[0]?.()).toBe(false);
    dialog.isOpen = true;
    expect(asks[0]?.()).toBe(true);
    teardown();
  });

  it('follows a player\'s pad that comes back under another index, leaves the other player\'s alone, and pauses when it goes again', () => {
    plugged = [0, 1];
    const { togglePause, teardown } = mount(true);
    const [one, two] = readers;
    const at = (read: (() => unknown) | undefined): number | undefined => (read?.() as { index: number } | null | undefined)?.index;
    plugged = [1];
    expect(at(one)).toBeUndefined();
    expect(at(two)).toBe(1);
    plugged = [1, 3];
    expect(at(one)).toBe(3);
    buttons.set(3, [0]);
    expect(at(one)).toBe(3);
    expect(at(two)).toBe(1);
    unplug(3);
    expect(togglePause).toHaveBeenCalledTimes(1);
    teardown();
  });

  it.each([false, true])('pauses again for a pad that came back under another index and went before a press (two players: %s)', (local2) => {
    plugged = [0, 1];
    const { togglePause, teardown } = mount(local2);
    plugged = [1];
    poll();
    unplug(0);
    plugged = [1, 3];
    poll();
    plugged = [1];
    poll();
    unplug(3);
    expect(togglePause).toHaveBeenCalledTimes(2);
    teardown();
  });

  it('leaves a paused fight paused, and stops listening at teardown', () => {
    const { togglePause, teardown } = mount(false);
    dialog.isOpen = true;
    unplug(0);
    dialog.isOpen = false;
    teardown();
    unplug(0);
    expect(togglePause).not.toHaveBeenCalled();
  });
});
