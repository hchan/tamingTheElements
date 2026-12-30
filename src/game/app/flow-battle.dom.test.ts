// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveV2 } from '@core/menu-index';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage, type Result, type SaveStore } from '../platform/storage/save-store';
import type { ArenaLaunch } from '../scenes/launch';
import { DOWNLOAD_REPLAY_ID } from '@ui/screens/arcade-versus-results';
import { REPLAY_PROMPT, REPLAY_STATUS_ID } from './replay-viewer';
import { advancedSave, objectivesView } from '@ui/screens/objectives';
import { titleForChapter } from '@ui/screens/titles';
import { clock, createRigs, fakeGame, flush, FAKE_REPLAY, WIN, launchOf as launchOfKit, newSession, started as startedKit, uiFor } from './flow-kit';

const m = vi.hoisted(() => ({
  webgl: true,
  createGame: vi.fn(),
  persistence: vi.fn(),
  download: vi.fn((): Promise<void> => Promise.resolve()),
}));

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => m.webgl }));
vi.mock('../boot/phaser-config', () => ({ createGame: m.createGame }));
vi.mock('../platform/storage/idb-save-store', () => ({ requestPersistence: m.persistence }));
vi.mock('./download', () => ({ downloadReplay: m.download }));
vi.mock('../platform/record-setting', () => ({ getRecordSetting: () => false }));

const { AppFlow, RETRY_SAVE_ID } = await import('./flow');
const { rig, pendingRig } = createRigs(AppFlow);
const started = (): Promise<void> => startedKit(m);
const launchOf = (): ArenaLaunch => launchOfKit(m);

// flow.ts lazy-loads these chunks with import(). The first import transforms the module in real time (slow under CPU
// load), and flush() only yields a fixed number of macrotasks. Warm the module cache once so later imports resolve
// as microtasks and flush() is enough regardless of load.
beforeAll(async () => {
  await Promise.all([
    import('@core/lazy-index'),
    import('../replay/playtest-recorder'),
    import('../boot/phaser-config'),
  ]);
});

beforeEach(() => {
  m.webgl = true;
  m.createGame.mockReset();
  m.persistence.mockReset();
  m.download.mockReset();
});
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});


describe('battle screen', () => {
  it('goes back to main without a pending match', async () => {
    const r = await rig();
    const s = r.screens.loading(null);
    s.mount(r.host);
    expect(r.navigate).toHaveBeenCalledWith('main');
    s.unmount();
  });

  it('shows the WebGL error without WebGL', async () => {
    m.webgl = false;
    const r = await pendingRig();
    r.screens.loading(null).mount(r.host);
    expect(r.host.querySelector('#battle')).not.toBeNull();
    expect(m.createGame).not.toHaveBeenCalled();
  });

  it('starts the arena with the scripted enemy and no recorder, and shows results on end', async () => {
    const g = fakeGame();
    m.createGame.mockReturnValue(g);
    const r = await pendingRig();
    const s = r.screens.loading(null);
    s.mount(r.host);
    expect(r.host.textContent).toContain('Loading');
    await started();
    expect(r.host.querySelector('#battle #game')).not.toBeNull();
    // The Loading heading must be gone once the game host is mounted: left in flow it pushes the canvas below the viewport (nightly 2026-12-17, responsive.spec).
    expect(r.host.textContent).not.toContain('Loading');
    expect(r.host.querySelector('#battle')?.children).toHaveLength(1);
    const launch = launchOf();
    expect(launch.recorder).toBeUndefined();
    expect(launch.tester).toBeUndefined();
    expect(typeof launch.enemy?.observe).toBe('function');
    expect(launch.setup.seed).toBe(5);
    launch.onEnd?.(WIN);
    await flush();
    expect(r.navigate).toHaveBeenCalledWith('victory');
    expect(r.replays.add).not.toHaveBeenCalled(); // nothing is stored without the flag or setting
    s.unmount();
    expect(g.destroy).toHaveBeenCalled();
  });

  it('records a replay when recording is on, and keeps it for the results screen', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await pendingRig({ record: true });
    r.screens.loading(null).mount(r.host);
    await started();
    const launch = launchOf();
    expect(typeof launch.recorder?.finish).toBe('function');
    if (launch.recorder) vi.spyOn(launch.recorder, 'finish').mockReturnValue(FAKE_REPLAY);
    launch.onEnd?.(WIN);
    await flush();
    expect(r.replays.add).toHaveBeenCalledTimes(1);
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    const dl = page.querySelector<HTMLButtonElement>(`#${DOWNLOAD_REPLAY_ID}`);
    expect(dl).not.toBeNull();
    dl?.click();
    expect(m.download).toHaveBeenCalledTimes(1);
  });

  it('with Cheats on records nothing, and the results offer no replay', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const session = newSession();
    session.enable();
    const r = await pendingRig({ record: true }, { tester: session });
    r.screens.loading(null).mount(r.host);
    await started();
    const launch = launchOf();
    expect(launch.recorder).toBeUndefined();
    launch.onEnd?.(WIN);
    await flush();
    expect(r.replays.add).not.toHaveBeenCalled();
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    expect(page.querySelector('#watchReplay')).toBeNull();
    expect(page.querySelector(`#${DOWNLOAD_REPLAY_ID}`)).toBeNull();
  });

  it('a failed replay write leaves a console.warn trace and still ends the match', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    m.createGame.mockReturnValue(fakeGame());
    const r = await pendingRig({ record: true });
    r.replays.add.mockRejectedValue(new Error('idb write failed'));
    r.screens.loading(null).mount(r.host);
    await started();
    const launch = launchOf();
    if (launch.recorder) vi.spyOn(launch.recorder, 'finish').mockReturnValue(FAKE_REPLAY);
    launch.onEnd?.(WIN);
    await flush();
    expect(r.replays.add).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(r.navigate).toHaveBeenCalledWith('victory');
  });

  it('the results screen shown again after the replay has the same fight and records nothing twice', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await pendingRig({ record: true });
    const save = vi.spyOn(r.store, 'save');
    const battle = r.screens.loading(null);
    battle.mount(r.host);
    await started();
    const launch = launchOf();
    if (launch.recorder) vi.spyOn(launch.recorder, 'finish').mockReturnValue(FAKE_REPLAY);
    launch.onEnd?.(WIN);
    await flush();
    battle.unmount();
    const page = document.createElement('div');
    const first = r.screens.victory(null);
    first.mount(page);
    const shown = page.innerHTML;
    const stored = await r.store.load();
    page.querySelector<HTMLButtonElement>('#watchReplay')?.click();
    first.unmount();
    const viewer = r.screens.replay(null);
    viewer.mount(r.host);
    await flush();
    viewer.unmount();
    r.screens.victory(null).mount(page);
    await flush();
    expect(page.querySelector('h1')?.textContent).toBe('Victory!');
    expect(page.innerHTML).toBe(shown);
    expect(await r.store.load()).toEqual(stored);
    expect(save).toHaveBeenCalledTimes(1);
    expect(r.replays.add).toHaveBeenCalledTimes(1);
    expect(m.createGame).toHaveBeenCalledTimes(1);
    // The results can be left and watched again: the replay is still the one of this fight.
    expect(page.querySelector('#watchReplay')).not.toBeNull();
  });

  it('Watch replay on the results screen opens the viewer on the match just played, once', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await pendingRig({ record: true });
    r.screens.loading(null).mount(r.host);
    await started();
    const launch = launchOf();
    if (launch.recorder) vi.spyOn(launch.recorder, 'finish').mockReturnValue(FAKE_REPLAY);
    launch.onEnd?.(WIN);
    await flush();
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    page.querySelector<HTMLButtonElement>('#watchReplay')?.click();
    expect(r.navigate).toHaveBeenLastCalledWith('replay');
    const viewer = document.createElement('div');
    r.screens.replay(null).mount(viewer);
    await flush();
    // The fake replay fails validation, which proves the viewer was handed it.
    expect(viewer.querySelector(`#${REPLAY_STATUS_ID}`)?.textContent).not.toBe(REPLAY_PROMPT);
    const again = document.createElement('div');
    r.screens.replay(null).mount(again);
    await flush();
    expect(again.querySelector(`#${REPLAY_STATUS_ID}`)?.textContent).toBe(REPLAY_PROMPT);
  });

  it('a failing replay store does not break the flow', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await pendingRig({ record: true });
    r.replays.add.mockRejectedValue(new Error('quota'));
    r.screens.loading(null).mount(r.host);
    await started();
    const launch = launchOf();
    if (launch.recorder) vi.spyOn(launch.recorder, 'finish').mockReturnValue(FAKE_REPLAY);
    launch.onEnd?.(WIN);
    await flush();
    expect(r.replays.add).toHaveBeenCalled();
    expect(r.navigate).toHaveBeenCalledWith('victory');
  });

  it('passes tester hooks and flags the session when tester mode is on', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const session = newSession();
    session.enable();
    const r = await pendingRig({}, { tester: session });
    r.screens.loading(null).mount(r.host);
    await started();
    const launch = launchOf();
    expect(launch.tester?.session).toBe(session);
    expect(typeof launch.tester?.openPanel).toBe('function');
    launch.onEnd?.(WIN);
    await flush();
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    expect(page.textContent).toContain('TESTER MODE');
    expect(page.textContent).toContain('throwaway slot');
  });

  it('failLoad shows the load error', async () => {
    const r = await pendingRig({ failLoad: true });
    r.screens.loading(null).mount(r.host);
    await flush();
    expect(r.host.textContent).toContain('Could not load your save');
    expect(r.host.textContent).toContain('Could not access storage.');
    expect(r.host.textContent).not.toContain('injected load failure');
  });

  it('a store that reports an error shows the load error', async () => {
    const real = createLocalSaveStore(createMemoryStorage(), clock);
    const store: SaveStore = { ...real, load: () => Promise.resolve({ ok: false, error: { kind: 'corrupt', message: 'bad json' } } as Result<SaveV2>) };
    const r = await pendingRig({}, { store });
    r.screens.loading(null).mount(r.host);
    await flush();
    expect(r.host.textContent).toContain('Could not load your save');
  });

  it('failSetup and failGame end in the battle error screen', async () => {
    for (const f of [{ failSetup: true }, { failGame: true }]) {
      const r = await pendingRig(f);
      r.screens.loading(null).mount(r.host);
      await flush();
      expect(r.host.textContent).toContain('The battle could not start');
      r.host.remove();
    }
  });

  it('an unmount during the load stops the start-up quietly', async () => {
    const r = await pendingRig();
    const s = r.screens.loading(null);
    s.mount(r.host);
    s.unmount();
    await flush();
    expect(m.createGame).not.toHaveBeenCalled();
  });

  it('an unmount during the save does not navigate to the results', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await pendingRig();
    const s = r.screens.loading(null);
    s.mount(r.host);
    await started();
    const launch = launchOf();
    s.unmount();
    launch.onEnd?.(WIN);
    await flush();
    expect(r.navigate).not.toHaveBeenCalledWith('victory');
  });

  it.each([
    ['answers with an error', () => Promise.resolve({ ok: false, error: { kind: 'storage', message: 'gone' } } as Result<SaveV2>)],
    ['rejects', () => Promise.reject(new Error('gone'))],
  ])('keeps a win when the save read at match end %s, and Retry saving adds it', async (_, broken: () => Promise<Result<SaveV2>>) => {
    m.createGame.mockReturnValue(fakeGame());
    const real = createLocalSaveStore(createMemoryStorage(), clock);
    let failing = false;
    const flaky: SaveStore = { ...real, load: () => (failing ? broken() : real.load()) };
    const r = await pendingRig({}, { store: flaky });
    await real.save(r.save);
    const xp = async (): Promise<number | undefined> => {
      const res = await real.load();
      return res.ok ? res.value.garrison[0]?.experience : undefined;
    };
    const before = await xp();
    r.screens.loading(null).mount(r.host);
    await started();
    failing = true;
    launchOf().onEnd?.(WIN);
    await flush();
    expect(await xp()).toBe(before);
    const page = document.createElement('div');
    document.body.append(page);
    r.screens.victory(null).mount(page);
    expect(page.textContent).toContain('Victory!');
    expect(page.textContent).toContain('Could not save progress');
    failing = false;
    page.querySelector<HTMLButtonElement>(`#${RETRY_SAVE_ID}`)?.click();
    await flush();
    expect(await xp()).toBeGreaterThan(before ?? Number.NaN);
    expect(page.querySelector(`#${RETRY_SAVE_ID}`)).toBeNull();
  });
});

// The arena reports the knockout (`onDecided`) a beat before `onEnd`, and leaving in that beat cancels `onEnd`.
describe('story fight record', () => {
  async function fought(): Promise<{ r: Awaited<ReturnType<typeof pendingRig>>; s: ReturnType<typeof r.screens.loading>; xp: () => Promise<number | undefined> }> {
    m.createGame.mockReturnValue(fakeGame());
    const r = await pendingRig();
    const s = r.screens.loading(null);
    s.mount(r.host);
    await started();
    const xp = async (): Promise<number | undefined> => {
      const loaded = await r.store.load();
      return loaded.ok ? loaded.value.garrison[0]?.experience : undefined;
    };
    return { r, s, xp };
  }

  it('is saved when the player leaves in the beat after the knockout', async () => {
    const { r, s, xp } = await fought();
    const before = await xp();
    launchOf().onDecided?.(WIN);
    s.unmount();
    await flush();
    expect(await xp()).toBe((before ?? 0) + 1);
    expect(r.navigate).not.toHaveBeenCalledWith('victory');
  });

  it('counts once and waits for the end of the beat to show the results', async () => {
    const { r, xp } = await fought();
    const before = await xp();
    launchOf().onDecided?.(WIN);
    await flush();
    expect(r.navigate).not.toHaveBeenCalledWith('victory');
    launchOf().onEnd?.(WIN);
    await flush();
    expect(await xp()).toBe((before ?? 0) + 1);
    expect(r.navigate).toHaveBeenCalledWith('victory');
  });

  it('beating the Eternal Void shows the chapter 4 objective done and earns the last title', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await rig();
    await r.store.save({ ...r.save, chapter: 4 });
    (r.flow as unknown as { ctx: { state: { pending: unknown } } }).ctx.state.pending = {
      ui: { ...uiFor(r.save), opponents: [{ id: 'boss', experience: 100, characterName: 'Eternal Void' }] },
      seed: 5,
    };
    r.screens.loading(null).mount(r.host);
    await started();
    launchOf().onDecided?.(WIN);
    launchOf().onEnd?.(WIN);
    await flush();
    const loaded = await r.store.load();
    if (!loaded.ok) throw new Error('the save loads');
    const view = objectivesView(loaded.value);
    expect(view.lines).toEqual(['The dark menace is defeated - objective complete']);
    expect(view.canAdvance).toBe(true);
    expect(titleForChapter(advancedSave(loaded.value).chapter)).toBe('Elemental Master');
  });
});
