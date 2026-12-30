// @vitest-environment happy-dom
// The replay on screen must still be there after browser Back then Forward, and after a reload
// (replay-empty-after-forward-1229). happy-dom's history does not move, so each entry's address and state are kept here.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SIM_VERSION, type ReplayFile } from '@core/menu-index';
import { navigateHash, replaceHash } from '@ui/dom';
import { startRouter } from '@ui/router';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage } from '../platform/storage/save-store';
import { AppFlow } from './flow';
import { WIN, flush, freshSave, launchOf, started, uiFor, type FlowMocks } from './flow-kit';
import { REPLAY_PROMPT, REPLAY_STATUS_ID } from './replay-viewer';

const m = vi.hoisted(() => ({ createGame: vi.fn() }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({ createGame: m.createGame }));
vi.mock('@core/lazy-index', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  validateReplay: (r: unknown) => ({ ok: true, value: r }),
  setupFromHeader: (header: unknown) => ({ fromHeader: header }),
}));

const REPLAY = { header: { simVersion: SIM_VERSION, tickCount: 100 } } as unknown as ReplayFile;

let host: HTMLElement;
let stop: () => void = () => undefined;
let store: ReturnType<typeof createLocalSaveStore>;

/** A page load: nothing in memory survives from an earlier one. */
function load(): AppFlow {
  host = document.createElement('main');
  document.body.replaceChildren(host);
  const flow = new AppFlow({
    store,
    flags: { ...DEFAULT_UI_FLAGS, record: true },
    now: () => 1,
    navigate: navigateHash,
    replace: replaceHash,
    replays: { add: () => Promise.resolve(), list: () => Promise.resolve([]) },
  });
  stop = startRouter(host, { ...flow.screens(), main: () => ({ mount: () => undefined, unmount: () => undefined }) });
  return flow;
}

interface Entry { readonly hash: string; readonly state: unknown }
const entry = (): Entry => ({ hash: window.location.hash, state: window.history.state });
/** Browser Back or Forward onto a kept entry. */
async function travel(to: Entry): Promise<void> {
  window.history.replaceState(to.state, '', to.hash); // happy-dom fires hashchange for this, a browser's own travel does too
  await flush();
}

const statusText = (): string | null | undefined => host.querySelector(`#${REPLAY_STATUS_ID}`)?.textContent;
const playbacks = (): unknown[] =>
  m.createGame.mock.calls.map((c) => (c[1] as { playback?: { replay: unknown } }).playback?.replay).filter(Boolean);

/** Fights, then presses "Watch replay"; returns the two history entries. */
async function watchFight(): Promise<{ results: Entry; viewer: Entry }> {
  const save = freshSave();
  await store.save(save);
  const flow = load();
  (flow as unknown as { ctx: { state: { pending: unknown } } }).ctx.state.pending = { ui: uiFor(save), seed: 5 };
  navigateHash('loading');
  await started(m as unknown as FlowMocks);
  const launch = launchOf(m as unknown as FlowMocks);
  if (launch.recorder) vi.spyOn(launch.recorder, 'finish').mockReturnValue(REPLAY);
  launch.onEnd?.(WIN);
  await vi.waitFor(() => { expect(host.querySelector('#watchReplay')).not.toBeNull(); });
  const results = entry();
  host.querySelector<HTMLButtonElement>('#watchReplay')?.click();
  await vi.waitFor(() => { expect(playbacks()).toHaveLength(1); });
  return { results, viewer: entry() };
}

beforeEach(() => {
  m.createGame.mockReset().mockReturnValue({ destroy: vi.fn(), events: { once: (_e: string, fn: () => void) => { queueMicrotask(fn); } } });
  window.history.replaceState(null, '', '/');
  store = createLocalSaveStore(createMemoryStorage(), () => 1);
});

afterEach(async () => {
  stop();
  await flush();
  document.body.replaceChildren();
});

describe('the replay on screen is kept on its history entry', () => {
  it('Back then Forward plays it again', async () => {
    const { results, viewer } = await watchFight();
    await travel(results);
    expect(host.querySelector('#watchReplay')).not.toBeNull();
    await travel(viewer);
    await vi.waitFor(() => { expect(playbacks()).toHaveLength(2); });
    expect(playbacks()[1]).toEqual(REPLAY);
  });

  it('a reload plays it again', async () => {
    await watchFight();
    stop();
    load();
    await vi.waitFor(() => { expect(playbacks()).toHaveLength(2); });
    expect(playbacks()[1]).toEqual(REPLAY);
  });

  it('a new visit to the viewer is still empty', async () => {
    await watchFight();
    navigateHash('about');
    await flush();
    navigateHash('replay');
    await flush();
    expect(statusText()).toBe(REPLAY_PROMPT);
    expect(playbacks()).toHaveLength(1);
  });
});
