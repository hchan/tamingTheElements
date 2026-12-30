// @vitest-environment happy-dom
// "Start a new save" against the real IndexedDB store, with a second tab sharing the same database.
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { newEmptyState } from '@core/menu-index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createIdbSaveStore } from '../../game/platform/storage/idb-save-store';
import { resetNotices } from '../../game/platform/storage/notices';
import { SAVE_KEY, createMemoryStorage, type StorageAdapter } from '../../game/platform/storage/save-store';
import { settingsScreen } from './settings';
import type { Screen } from './screen';

let screen: Screen | undefined;
let root: HTMLElement;
let mirror: StorageAdapter;

const tab = () => createIdbSaveStore(mirror, () => 5, { channel: null, notify: () => undefined });

const button = (): HTMLButtonElement | undefined =>
  [...root.querySelectorAll('button')].find((b) => b.textContent === 'Start a new save');

/** Tab A on the damaged Settings screen. */
async function openDamaged(a = tab()) {
  await a.save(newEmptyState());
  const d = await openDB('tte');
  await d.put('saves', { schemaVersion: 2, chapter: 'x' }, 'main');
  await d.clear('backups');
  d.close();
  mirror.removeItem(SAVE_KEY);
  screen = settingsScreen(a);
  screen.mount(root);
  await vi.waitFor(() => { expect(button()).toBeDefined(); });
  return a;
}

async function confirm(): Promise<void> {
  button()?.click();
  await vi.waitFor(() => { expect(document.querySelector('#askAction')).not.toBeNull(); });
  document.querySelector<HTMLButtonElement>('#askAction')?.click();
  await vi.waitFor(() => { expect(root.querySelector('form')).not.toBeNull(); });
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  mirror = createMemoryStorage();
  resetNotices();
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  document.body.replaceChildren();
  document.documentElement.removeAttribute('style');
});

describe('Start a new save against the real store', () => {
  it('keeps the save another tab made while this screen was open', async () => {
    const a = await openDamaged();
    await tab().save({ ...newEmptyState(), chapter: 3 });
    await confirm();
    const r = await a.load();
    expect(r.ok && r.value.chapter).toBe(3);
    await vi.waitFor(() => { expect(root.textContent).toContain('Your save can be read now, so it was kept.'); });
    expect(root.textContent).not.toContain('New save started.');
  });

  it('still replaces a save that is damaged at the moment of the confirm', async () => {
    const a = await openDamaged();
    await confirm();
    const r = await a.load();
    expect(r.ok && r.value.chapter).toBe(0);
    await vi.waitFor(() => { expect(root.textContent).toContain('New save started.'); });
  });

  it('ignores another press while the store is still busy with the first', async () => {
    let open: () => void = () => undefined;
    let slow = Promise.resolve();
    const real = tab();
    await openDamaged({ ...real, load: async () => { await slow; return real.load(); } });
    slow = new Promise<void>((resolve) => { open = resolve; });
    button()?.click();
    document.querySelector<HTMLButtonElement>('#askAction')?.click();
    await vi.waitFor(() => { expect(document.querySelector('#askAction')).toBeNull(); });
    button()?.click();
    expect(document.querySelector('[role=alertdialog]')).toBeNull();
    expect(button()?.disabled).toBe(false);
    open();
    await vi.waitFor(() => { expect(root.querySelector('form')).not.toBeNull(); });
  });

  it('asks again after Cancel', async () => {
    await openDamaged();
    button()?.click();
    document.querySelector<HTMLButtonElement>('.askSafe, #askSafe')?.click();
    await vi.waitFor(() => { expect(document.querySelector('#askAction')).toBeNull(); });
    await vi.waitFor(() => {
      button()?.click();
      expect(document.querySelector('#askAction')).not.toBeNull();
    });
  });
});
