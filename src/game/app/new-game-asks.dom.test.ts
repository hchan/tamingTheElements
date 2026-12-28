// @vitest-environment happy-dom
// `#newGame` is an address, not a button: typed, bookmarked or reached with Back/Forward it replaced the whole save
// without asking (progress-not-lost-by-address-or-tabs-1228). It asks first whenever there is a save to lose.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { navigateHash, replaceHash } from '@ui/dom';
import { startRouter } from '@ui/router';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { SAVE_KEY, createMemoryStorage, type SaveStore, type StorageAdapter } from '../platform/storage/save-store';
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

  it('asks for a save with progress whose time stamp was damaged', async () => {
    const saved = JSON.parse(await seedProgress()) as Record<string, unknown>;
    storage.setItem(SAVE_KEY, JSON.stringify({ ...saved, savedAt: null }));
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

describe('#newGame with no save', () => {
  it('goes straight into the intro', async () => {
    await open();
    expect(dialog()).toBeNull();
    expect(m.createGame).toHaveBeenCalledTimes(1);
    await endIntro();
    expect(window.location.hash).toBe('#garrison');
  });
});
