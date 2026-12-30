// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { newGame, seedSfc32, type SaveV2 } from '@core/menu-index';
import type { MatchSetup as UiSetup } from '@ui/screens/garrison-model';
import type { ArenaLaunch, MatchEnd } from '../scenes/launch';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage, type SaveStore } from '../platform/storage/save-store';
import { clock, createRigs, fakeGame, flush, freshSave, launchOf as launchOfKit, started as startedKit, uiFor, type Rig } from './flow-kit';

const m = vi.hoisted(() => ({ webgl: true, createGame: vi.fn(), persistence: vi.fn(), download: vi.fn() }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => m.webgl }));
vi.mock('../boot/phaser-config', () => ({ createGame: m.createGame }));
vi.mock('../platform/storage/idb-save-store', () => ({ requestPersistence: m.persistence }));
vi.mock('../platform/record-setting', () => ({ getRecordSetting: () => false }));

const { AppFlow } = await import('./flow');
const { pendingRig } = createRigs(AppFlow);
const started = (): Promise<void> => startedKit(m);
const launchOf = (): ArenaLaunch => launchOfKit(m);
const SNAG: MatchEnd = { winner: 0, activeSlot: 0, capturedIndices: [0] };

beforeAll(async () => {
  await Promise.all([import('@core/lazy-index'), import('../replay/playtest-recorder'), import('../boot/phaser-config')]);
});
beforeEach(() => {
  m.createGame.mockReset();
  m.createGame.mockReturnValue(fakeGame());
});
afterEach(() => {
  document.body.replaceChildren();
});

/** A started fight that can Snag its foe. */
async function fight(store?: SaveStore): Promise<Rig> {
  const r = await pendingRig({}, store ? { store } : {});
  const ui: UiSetup = { ...uiFor(r.save), opponents: [{ id: 'opp', experience: 1, characterName: 'Fiara' }] };
  (r.flow as unknown as { ctx: { state: { pending: unknown } } }).ctx.state.pending = { ui, seed: 5 };
  r.screens.loading(null).mount(r.host);
  await started();
  return r;
}

/** What "New game" or an import in another tab leaves in storage. */
const otherGame = (): SaveV2 => newGame(seedSfc32(9, 'meta'), { now: () => clock() + 1 });

async function results(r: Rig): Promise<string> {
  r.screens.victory(null).mount(r.host);
  await flush();
  return r.host.textContent;
}

const stored = async (store: SaveStore): Promise<SaveV2> => {
  const got = await store.load();
  if (!got.ok) throw new Error('unreadable');
  return got.value;
};

describe('the save is replaced in another tab during a fight', () => {
  it('adds nothing from the old game to the new one, and says so', async () => {
    const r = await fight();
    const other = otherGame();
    await r.store.save(other);
    launchOf().onEnd?.(SNAG);
    await flush();
    expect((await stored(r.store)).garrison).toEqual(other.garrison);
    const text = await results(r);
    expect(text).toContain('played on another save');
    expect(text).not.toContain('Snagged');
    expect(text).not.toContain('Retry saving');
  });

  it('also when the save is replaced between the read and the write', async () => {
    const real = createLocalSaveStore(createMemoryStorage(), clock);
    const other = otherGame();
    let replace = false;
    const store: SaveStore = {
      ...real,
      save: async (state, rebase) => {
        if (replace) {
          replace = false;
          await real.save(other);
        }
        return real.save(state, rebase);
      },
    };
    await real.save(freshSave()); // what the fight starts from
    const r = await fight(store);
    replace = true;
    launchOf().onEnd?.(SNAG);
    await flush();
    expect((await stored(real)).garrison).toEqual(other.garrison);
    expect(await results(r)).toContain('played on another save');
  });

  it('still adds the fight to the same game', async () => {
    const r = await fight();
    launchOf().onEnd?.(SNAG);
    await flush();
    expect((await stored(r.store)).garrison).toHaveLength(2);
    expect(await results(r)).toContain('Snagged Fiara!');
  });
});
