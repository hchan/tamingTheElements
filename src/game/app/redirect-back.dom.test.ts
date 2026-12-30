// @vitest-environment happy-dom
// An address that only passes the player on (a result or fight with nothing behind it) must not stay in the history:
// Back would land on it, be passed on again, and never get past (back-and-forward-everywhere-1228).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { navigateHash, replaceHash } from '@ui/dom';
import { startRouter } from '@ui/router';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage } from '../platform/storage/save-store';
import type { ReplayStore } from '../platform/storage/replay-store';
import { AppFlow } from './flow';
import { WIN, flush, freshSave, launchOf, started, uiFor, type FlowMocks } from './flow-kit';

const m = vi.hoisted(() => ({ createGame: vi.fn() }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({ createGame: m.createGame }));

let host: HTMLElement;
let stop: () => void = () => undefined;
let flow: AppFlow;
let store: ReturnType<typeof createLocalSaveStore>;

beforeEach(async () => {
  m.createGame.mockReset().mockReturnValue({ destroy: vi.fn(), events: { once: () => undefined } });
  window.location.hash = '';
  host = document.createElement('main');
  document.body.append(host);
  store = createLocalSaveStore(createMemoryStorage(), () => 1);
  flow = new AppFlow({
    store,
    flags: DEFAULT_UI_FLAGS,
    now: () => 1,
    navigate: navigateHash,
    replace: replaceHash,
    replays: {} as ReplayStore,
  });
  stop = startRouter(host, { ...flow.screens(), main: () => ({ mount: () => undefined, unmount: () => undefined }) });
  navigateHash('about');
  await flush();
});

afterEach(() => {
  stop();
  document.body.replaceChildren();
});

/** Opens `route` and returns how many history entries that left behind. */
async function entriesAfter(route: string): Promise<number> {
  const before = window.history.length;
  navigateHash(route);
  await flush();
  return window.history.length - before;
}

describe('addresses that pass the player on', () => {
  it.each([
    ['victory', '#main'],
    ['loading', '#main'],
    ['battleground', '#garrison'],
    ['defeat', '#main'],
  ])('#%s with nothing behind it takes its own history entry over, so Back gets past', async (route, lands) => {
    const added = await entriesAfter(route);
    expect(window.location.hash).toBe(lands);
    expect(added).toBe(1);
  });

  it('a finished new game takes the intro over, so Back from the garrison does not start another save', async () => {
    const before = window.history.length;
    navigateHash('newGame');
    await flush();
    const launch = m.createGame.mock.calls[0]?.[2] as { onEnd: () => void };
    launch.onEnd();
    await flush();
    expect(window.location.hash).toBe('#garrison');
    expect(window.history.length - before).toBe(1);
  });

  it('the results take the finished fight over, so Back from them returns to where the fight was started', async () => {
    const save = freshSave();
    await store.save(save);
    (flow as unknown as { ctx: { state: { pending: unknown } } }).ctx.state.pending = { ui: uiFor(save), seed: 5 };
    const before = window.history.length;
    navigateHash('loading');
    await started(m as unknown as FlowMocks);
    launchOf(m as unknown as FlowMocks).onEnd?.(WIN);
    await vi.waitFor(() => { expect(window.location.hash).toBe('#victory'); });
    await flush();
    expect(window.history.length - before).toBe(1);
  });
});
