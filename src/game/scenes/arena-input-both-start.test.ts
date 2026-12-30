/**
 * Two players, two pads: Start pressed by both in one frame is one pause (or one resume), not a toggle and its undoing.
 * Real keyboard agents, pad reading and pause toggle; only the views and the driver are faked.
 */
import { describe, expect, it, vi } from 'vitest';
import { Cmd, type ObservationView, type RenderView, type SimWorld } from '@core/index';
import { togglePause } from './arena-pause';

vi.mock('../hud/action-bar-view', () => ({ ActionBarView: function () { /* not drawn */ } }));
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

const fakePad = (index: number) => ({ index, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
const pads = [fakePad(0), fakePad(1)];
vi.stubGlobal('navigator', { getGamepads: () => pads });

const { mountArenaInput } = await import('./arena-input');

describe('Start on both pads', () => {
  it('pauses once, then resumes once; one pad alone still toggles each press', async () => {
    let paused = false;
    let tick = 0; // the game clock runs, so a swap is not sent twice
    const driver = { isPausedFor: () => paused, pause: () => { paused = true; }, resume: () => { paused = false; } };
    const input = mountArenaInput({
      scene: {} as never,
      launch: { local2: true } as never,
      world: { state: { arcade: new Int32Array(1), world: [0] } } as unknown as SimWorld,
      view: { actionBar: () => ({ tick: tick++ }) } as unknown as RenderView,
      arcade: true, online: false,
      swapNotice: () => undefined, audio: () => undefined, cheat: () => undefined,
      togglePause: () => { togglePause({ driver, ended: false, online: false, keyboard: undefined, second: undefined, dialog: undefined }); },
      clicks: [], cleanups: [],
    });
    /** One frame, polled as the Arena does, with Start down on the pads listed. */
    const frame = async (...down: number[]): Promise<void> => {
      for (const p of pads) p.buttons[9] = { pressed: down.includes(p.index), value: 0 };
      input.keyboard.pollPad();
      input.second?.pollPad();
      await Promise.resolve();
    };
    await frame();
    await frame(0, 1);
    expect(paused).toBe(true);
    await frame();
    await frame(0, 1);
    expect(paused).toBe(false);
    for (const [side, after] of [[1, true], [0, false], [1, true]] as const) {
      await frame();
      await frame(side);
      expect(paused).toBe(after);
    }
    // Each side's Tag stays its own, pressed in the same tick.
    const press = (code: string): void => {
      keys.dispatchEvent(Object.assign(new Event('keydown'), { code, repeat: false, shiftKey: false, ctrlKey: false }));
    };
    const tags = Cmd.swap1 | Cmd.swap2;
    press('Digit9');
    expect((input.keyboard.observe({} as ObservationView) & tags)).toBe(Cmd.swap1);
    expect((input.second?.observe({} as ObservationView) ?? 0) & tags).toBe(0);
    press('Comma');
    expect((input.keyboard.observe({} as ObservationView) & tags)).toBe(0);
    expect((input.second?.observe({} as ObservationView) ?? 0) & tags).toBe(Cmd.swap2);
  });
});
