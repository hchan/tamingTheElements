import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RenderView, SimWorld } from '@core/index';

/** The pad readers the two players were built with. */
const readers: (() => unknown)[] = [];
const dialog = { isOpen: false, destroy: (): void => undefined };

vi.mock('../hud/action-bar-view', () => ({ ActionBarView: class { readonly shown = true; } }));
vi.mock('../input/keyboard-agent', () => ({
  KeyboardAgent: class {
    constructor(o: { gamepad: () => unknown }) { readers.push(o.gamepad); }
    attach(): () => void { return () => undefined; }
    currentBindings(): object { return {}; }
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
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));
vi.mock('../platform/test-hook', () => ({ counted: (w: unknown) => w }));
vi.mock('@core/index', () => ({ benchRows: () => [], flagsFromBits: () => ({ yAssist: false }), World: { flags: 0 } }));

const win = Object.assign(new EventTarget(), { location: { search: '' } });
vi.stubGlobal('window', win);
const pad = (index: number): object => ({ index, connected: true, axes: [], buttons: [] });
vi.stubGlobal('navigator', { getGamepads: () => [pad(0), pad(1), pad(2)] });

const { mountArenaInput } = await import('./arena-input');

function mount(local2: boolean): { togglePause: ReturnType<typeof vi.fn>; teardown: () => void } {
  const togglePause = vi.fn();
  const cleanups: (() => void)[] = [];
  mountArenaInput({
    scene: {} as never,
    launch: { local2 } as never,
    world: { state: { arcade: new Int32Array(0) } } as unknown as SimWorld,
    view: {} as RenderView, arcade: false, online: false,
    swapNotice: () => undefined, audio: () => undefined, togglePause, cheat: () => undefined,
    clicks: [], cleanups,
  });
  for (const read of readers) read(); // the fight polls its pads every frame
  return { togglePause, teardown: () => { for (const c of cleanups) c(); } };
}

const unplug = (index: number): void => {
  win.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: { index } }));
};

describe('a pad unplugged mid-fight', () => {
  beforeEach(() => {
    readers.length = 0;
    dialog.isOpen = false;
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
