// @vitest-environment happy-dom
// `#newGame` is an address, not a button: typed, bookmarked or reached with Back/Forward it replaced the whole save
// without asking (progress-not-lost-by-address-or-tabs-1228). It asks first whenever there is a save to lose.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { navigateHash, replaceHash } from '@ui/dom';
import { startRouter } from '@ui/router';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { onNotice } from '../platform/storage/notices';
import { SAVE_KEY, SAVE_UNREADABLE, createMemoryStorage, type SaveStore, type StorageAdapter } from '../platform/storage/save-store';
import type { ReplayStore } from '../platform/storage/replay-store';
import { AppFlow } from './flow';
import { flush, freshSave } from './flow-kit';

const m = vi.hoisted(() => ({ createGame: vi.fn() }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({ createGame: m.createGame }));

let stop: () => void = () => undefined;
let storage: StorageAdapter;
let store: SaveStore;

beforeEach(async () => {
  m.createGame.mockReset().mockReturnValue({ destroy: vi.fn(), events: { once: () => undefined } });
  window.location.hash = '';
  storage = createMemoryStorage();
  store = createLocalSaveStore(storage, () => 5);
  const host = document.createElement('main');
  document.body.append(host);
  const flow = new AppFlow({
    store,
    flags: DEFAULT_UI_FLAGS,
    now: () => 9,
    navigate: navigateHash,
    replace: replaceHash,
    replays: {} as ReplayStore,
  });
  stop = startRouter(host, { ...flow.screens(), main: () => ({ mount: () => undefined, unmount: () => undefined }) });
  navigateHash('about');
  await flush();
});

afterEach(async () => {
  navigateHash('about');
  await flush();
  stop();
  document.body.replaceChildren();
});

const seedProgress = async (): Promise<string> => {
  await store.save({ ...freshSave(), chapter: 3, tourClears: 4 });
  return storage.getItem(SAVE_KEY) ?? '';
};
const open = async (): Promise<void> => {
  navigateHash('newGame');
  await flush();
};
const dialog = (): Element | null => document.querySelector('[role="alertdialog"]');
const answer = async (id: 'askSafe' | 'askAction'): Promise<void> => {
  const button = document.getElementById(id);
  if (!button) throw new Error(`no ${id} button`);
  button.click();
  await flush();
};
const endIntro = async (): Promise<void> => {
  (m.createGame.mock.calls[0]?.[2] as { onEnd: () => void } | undefined)?.onEnd();
  await flush();
};

describe('#newGame with a save to lose', () => {
  it('asks before the intro starts, with Cancel focused, and writes nothing meanwhile', async () => {
    const before = await seedProgress();
    await open();
    expect(dialog()?.textContent).toContain('Start a new save?');
    expect(document.activeElement?.id).toBe('askSafe');
    expect(m.createGame).not.toHaveBeenCalled();
    expect(storage.getItem(SAVE_KEY)).toBe(before);
  });

  it('declining keeps the save and goes to the main menu in place of the address', async () => {
    const before = await seedProgress();
    const entries = window.history.length;
    await open();
    await answer('askSafe');
    expect(window.location.hash).toBe('#main');
    expect(window.history.length - entries).toBe(1);
    expect(storage.getItem(SAVE_KEY)).toBe(before);
    expect(m.createGame).not.toHaveBeenCalled();
  });

  it('accepting plays the intro and then writes the new save', async () => {
    await seedProgress();
    await open();
    await answer('askAction');
    await endIntro();
    expect(window.location.hash).toBe('#garrison');
    const r = await store.load();
    expect(r.ok && [r.value.chapter, r.value.tourClears]).toEqual([1, 0]);
  });

  it('asks too when the stored save cannot be read', async () => {
    storage.setItem(SAVE_KEY, 'not json');
    await open();
    expect(dialog()).not.toBeNull();
    expect(m.createGame).not.toHaveBeenCalled();
  });

  it('takes back the notice that the save cannot be read once the new one is written', async () => {
    storage.setItem(SAVE_KEY, 'not json');
    const taken: string[] = [];
    const off = onNotice((message, withdrawn) => {
      if (withdrawn) taken.push(message);
    });
    await open();
    await answer('askAction');
    expect(taken).not.toContain(SAVE_UNREADABLE);
    await endIntro();
    expect(taken).toContain(SAVE_UNREADABLE);
    off();
  });

  it('asks for a repaired save that lost only its time stamp, which IndexedDB hands back as 0', async () => {
    vi.spyOn(store, 'load').mockResolvedValue({ ok: true, value: { ...freshSave(), chapter: 3, savedAt: 0 } });
    await open();
    expect(dialog()).not.toBeNull();
    expect(m.createGame).not.toHaveBeenCalled();
  });

  it('leaving while asked closes the question and does not pull the player back', async () => {
    const before = await seedProgress();
    await open();
    navigateHash('about');
    await flush();
    expect(dialog()).toBeNull();
    expect(window.location.hash).toBe('#about');
    expect(storage.getItem(SAVE_KEY)).toBe(before);
  });
});

describe('a save imported or started in another tab while the intro plays', () => {
  const imported = async (): Promise<string> => {
    await store.save({ ...freshSave(), createdTime: 77, chapter: 5, tourClears: 2 });
    return storage.getItem(SAVE_KEY) ?? '';
  };

  it.each([['a save', true], ['no save', false]])('is asked about before it is replaced (%s at first)', async (_name, seeded) => {
    if (seeded) await seedProgress();
    await open();
    if (seeded) await answer('askAction');
    const other = await imported();
    await endIntro();
    expect(dialog()?.textContent).toContain('Start a new save?');
    expect(storage.getItem(SAVE_KEY)).toBe(other);
    await answer('askSafe');
    expect(window.location.hash).toBe('#main');
    expect(storage.getItem(SAVE_KEY)).toBe(other);
  });

  it('is replaced once the player says so', async () => {
    await open();
    await imported();
    await endIntro();
    await answer('askAction');
    expect(window.location.hash).toBe('#garrison');
    const r = await store.load();
    expect(r.ok && r.value.chapter).toBe(1);
  });
});

describe('#newGame with no save', () => {
  it('goes straight into the intro', async () => {
    await open();
    expect(dialog()).toBeNull();
    expect(m.createGame).toHaveBeenCalledTimes(1);
    await endIntro();
    expect(window.location.hash).toBe('#garrison');
  });
});
