// @vitest-environment happy-dom
// Two tabs share one save. Every writer read it in one transaction and wrote it in another, so a write from the other
// tab in between was dropped (progress-not-lost-by-address-or-tabs-1228). Real stores over one database, one per tab.
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { levelFromXp, type MatchReport, type SaveV2 } from '@core/menu-index';
import { getBindings, resetBindings } from '../platform/input/bindings';
import { createIdbSaveStore } from '../platform/storage/idb-save-store';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { finishPendingBindings, notePendingBindings } from '../platform/storage/pending-bindings';
import { createMemoryStorage, type SaveStore } from '../platform/storage/save-store';
import { keyBindingsScreen } from '@ui/screens/key-bindings';
import { objectivesScreen } from '@ui/screens/objectives';
import { settingsScreen } from '@ui/screens/settings';
import { buttonById, keydownOnWindow } from '@ui/dom-nav-kit';
import { createRigs, fakeGame, freshSave, WIN, type Rig } from './flow-kit';
import { createLadderRecorder } from './online-ladder';
import { recordTourClear } from './tour-clears';

const m = vi.hoisted(() => ({ createGame: vi.fn() }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({ createGame: m.createGame }));

const { AppFlow } = await import('./flow');
const { pendingRig } = createRigs(AppFlow);

beforeAll(async () => {
  await Promise.all([import('@core/lazy-index'), import('../replay/playtest-recorder'), import('../boot/phaser-config')]);
});

/** A first import of the fight chunks can take seconds on a loaded machine. */
const WAIT = { timeout: 60_000 }; // timeout-floor-ok: a poll bound inside a test, not a test timeout
let ticks = 0;
const tab = (): SaveStore => createIdbSaveStore(undefined, () => ++ticks, { notify: () => undefined, channel: null });

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  window.location.hash = '';
  m.createGame.mockReset().mockImplementation(fakeGame);
});
afterEach(() => {
  document.body.replaceChildren();
  resetBindings();
});

const stored = async (store: SaveStore): Promise<SaveV2> => {
  const r = await store.load();
  if (!r.ok) throw new Error(r.error.kind);
  return r.value;
};
/** What the other tab does meanwhile: something finished there adds to the save. */
const otherTabWins = (other: SaveStore) => async (): Promise<void> => {
  const now = await stored(other);
  await other.save({ ...now, tourClears: now.tourClears + 1 });
};
/** `mine`, with the other tab's write landing right after the next armed read. */
function interrupted(mine: SaveStore): { store: SaveStore; arm: (other: () => Promise<void>) => void } {
  let next: (() => Promise<void>) | undefined;
  return {
    store: {
      ...mine,
      load: async () => {
        const r = await mine.load();
        const other = next;
        next = undefined;
        await other?.();
        return r;
      },
    },
    arm: (other) => {
      next = other;
    },
  };
}

const local = (): [SaveStore, SaveStore] => {
  const storage = createMemoryStorage();
  return [createLocalSaveStore(storage, () => ++ticks), createLocalSaveStore(storage, () => ++ticks)];
};

describe('two tabs finishing at about the same time', () => {
  it('keeps the XP of both fights', async () => {
    const [a, b] = [tab(), tab()];
    await a.save(freshSave());
    const rigs: Rig[] = [await pendingRig({}, { store: a }), await pendingRig({}, { store: b })];
    for (const [i, r] of rigs.entries()) {
      r.screens.loading(null).mount(r.host);
      await vi.waitFor(() => {
        expect(m.createGame).toHaveBeenCalledTimes(i + 1);
      }, WAIT);
    }
    for (const call of m.createGame.mock.calls) (call[1] as { onEnd: (end: typeof WIN) => void }).onEnd(WIN);
    await vi.waitFor(() => {
      for (const r of rigs) expect(r.navigate).toHaveBeenCalledWith('victory');
    }, WAIT);
    const gained = rigs.map((r) => (r.flow as unknown as { ctx: { state: { report: MatchReport } } }).ctx.state.report.xp?.gained ?? 0);
    expect(Math.min(...gained)).toBeGreaterThan(0);
    const before = freshSave().garrison[0]?.experience ?? 0;
    expect((await stored(a)).garrison[0]?.experience).toBe(before + (gained[0] ?? 0) + (gained[1] ?? 0));
  });

  it.each([
    ['IndexedDB', (): [SaveStore, SaveStore] => [tab(), tab()]],
    ['localStorage', local],
  ])('counts both World Tour clears (%s)', async (_name, tabs) => {
    const [a, b] = tabs();
    await a.save(freshSave());
    await stored(b); // both tabs have the database open, as two loaded pages do
    const marks = createMemoryStorage();
    await Promise.all([recordTourClear(a, marks), recordTourClear(b, marks)]);
    expect((await stored(a)).tourClears).toBe(2);
  });
});

describe('an Online match ending while the other tab writes', () => {
  it('counts the match and keeps the other tab’s write', async () => {
    const [a, b] = [tab(), tab()];
    await a.save(freshSave());
    const mine = interrupted(a);
    mine.arm(otherTabWins(b));
    const shown = await createLadderRecorder(() => mine.store, () => Date.UTC(2026, 11, 28))(1, 0, 0);
    const save = await stored(b);
    expect([save.ladder.wins, save.tourClears]).toEqual([1, 1]);
    expect(shown?.rating).toBe(save.ladder.rating);
  });
});

/** Chapter 2 with its objective met: three heroes at level 10. */
function chapter2Met(): SaveV2 {
  let xp = 0;
  while (levelFromXp(xp) < 10) xp += 1;
  const garrison = ['a', 'b', 'c'].map((id) => ({ id, experience: xp, characterName: 'Fiara' }));
  return { ...freshSave(), chapter: 2, garrison };
}

describe('a screen writing while the other tab writes', () => {
  const openObjectives = async (store: SaveStore): Promise<{ press: () => void; navigate: ReturnType<typeof vi.fn> }> => {
    const host = document.createElement('div');
    document.body.append(host);
    const navigate = vi.fn();
    objectivesScreen({ store, navigate, captureKey: () => 'C' }).mount(host);
    await vi.waitFor(() => {
      expect(host.querySelector('button.clickable')).not.toBeNull();
    });
    return { press: () => host.querySelector<HTMLButtonElement>('button.clickable')?.click(), navigate };
  };

  it('beginning the next chapter keeps what the other tab added since the screen opened', async () => {
    const [a, b] = [tab(), tab()];
    await a.save(chapter2Met());
    const screen = await openObjectives(a);
    await otherTabWins(b)();
    screen.press();
    await vi.waitFor(() => {
      expect(screen.navigate).toHaveBeenCalledWith('battleground');
    });
    const save = await stored(b);
    expect([save.chapter, save.tourClears]).toEqual([3, 1]);
  });

  it('a chapter the other tab already began is not rolled back to how this one remembers it', async () => {
    const [a, b] = [tab(), tab()];
    await a.save(chapter2Met());
    const screen = await openObjectives(a);
    await b.save({ ...(await stored(b)), chapter: 3, tourClears: 1 });
    screen.press();
    await vi.waitFor(() => {
      expect(screen.navigate).toHaveBeenCalledWith('battleground');
    });
    const save = await stored(b);
    expect([save.chapter, save.tourClears]).toEqual([3, 1]);
  });

  it('saving Settings keeps the other tab’s write', async () => {
    const [a, b] = [tab(), tab()];
    await a.save(freshSave());
    const mine = interrupted(a);
    const host = document.createElement('div');
    document.body.append(host);
    settingsScreen(mine.store).mount(host);
    await vi.waitFor(() => {
      expect(host.querySelector('form')).not.toBeNull();
    });
    mine.arm(otherTabWins(b));
    host.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    await vi.waitFor(() => {
      expect(window.location.hash).toBe('#main');
    });
    expect((await stored(b)).tourClears).toBe(1);
  });

  it('rebinding a key keeps the other tab’s write', async () => {
    const [a, b] = [tab(), tab()];
    await a.save(freshSave());
    const mine = interrupted(a);
    const host = document.createElement('div');
    document.body.append(host);
    const screen = keyBindingsScreen(mine.store);
    screen.mount(host);
    mine.arm(otherTabWins(b));
    buttonById('bind-dash-0').click();
    keydownOnWindow('KeyG');
    await vi.waitFor(async () => {
      expect((await stored(b)).keyBindings?.['dash']?.[0]).toBe('KeyG');
    });
    expect(getBindings().dash[0]).toBe('KeyG');
    expect((await stored(b)).tourClears).toBe(1);
    screen.unmount();
  });

  it('a key change finished at start-up keeps the other tab’s write', async () => {
    const [a, b] = [tab(), tab()];
    await a.save(freshSave());
    const storage = createMemoryStorage();
    notePendingBindings({ dash: ['KeyG'] }, storage);
    const mine = interrupted(a);
    mine.arm(otherTabWins(b));
    finishPendingBindings(freshSave(), mine.store, storage);
    await vi.waitFor(async () => {
      expect((await stored(b)).keyBindings?.['dash']).toEqual(['KeyG']);
    });
    expect((await stored(b)).tourClears).toBe(1);
  });
});
