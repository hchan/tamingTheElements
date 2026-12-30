// @vitest-environment happy-dom
// Settings export and import over the real IndexedDB store (import-faults-1229).
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { setSavedPrefs } from '../../game/platform/a11y/prefs';
import { createSaveStore } from '../../game/platform/storage/create-save-store';
import { buildExport } from '../../game/platform/storage/export-import';
import { createIdbSaveStore } from '../../game/platform/storage/idb-save-store';
import { settingsScreen } from './settings';
import type { Screen } from './screen';

let ticks = 0;
let screen: Screen;
let root: HTMLElement;

async function open(): Promise<void> {
  root = document.createElement('div');
  document.body.append(root);
  screen = settingsScreen(createSaveStore(() => ++ticks));
  screen.mount(root);
  await vi.waitFor(() => { expect(root.querySelector('form')).not.toBeNull(); });
}

function pick(read: () => Promise<string>): void {
  const input = root.querySelector<HTMLInputElement>('input[type=file]');
  if (!input) throw new Error('no file input');
  Object.defineProperty(input, 'files', { value: [{ text: read }], configurable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

const otherTab = () => createIdbSaveStore(localStorage, () => ++ticks, { notify: () => undefined, channel: null });
const submit = (): void => {
  root.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
};
const theirs: SaveV2 = { ...newEmptyState(), chapter: 3, displaySettings: 1.6, reduceMotion: true, highContrast: true };

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  window.location.hash = '';
});
afterEach(() => {
  screen.unmount();
  setSavedPrefs({});
  document.body.replaceChildren();
  document.documentElement.removeAttribute('style');
});

describe('Settings import faults', () => {
  it('a damaged file with a very long value does not flood the screen', async () => {
    await open();
    pick(() => Promise.resolve(JSON.stringify({ ...newEmptyState(), chapter: 'z'.repeat(5000) })));
    const line = (): string => root.querySelector('.settingsTransfer .settingsStatus')?.textContent ?? '';
    await vi.waitFor(() => { expect(line()).toContain('The save file is invalid'); });
    expect(line().length).toBeLessThan(250);
  });

  it('asks nothing when the file is read after the player has left Settings', async () => {
    await open();
    let finish: (text: string) => void = () => undefined;
    pick(() => new Promise((resolve) => {
      finish = resolve;
    }));
    screen.unmount();
    finish(buildExport(theirs).text);
    await new Promise((r) => setTimeout(r, 100));
    expect(document.querySelector('[role=alertdialog]')).toBeNull();
  });

  it('Save keeps what another tab imported for the choices left untouched here', async () => {
    await open();
    await otherTab().importJson(JSON.stringify(theirs));
    submit();
    await vi.waitFor(() => { expect(window.location.hash).toBe('#main'); });
    const r = await otherTab().load();
    expect(r.ok && r.value).toMatchObject({ chapter: 3, displaySettings: 1.6, reduceMotion: true, highContrast: true });
  });

  it('Save still writes a choice changed here over the other tab', async () => {
    await open();
    await otherTab().importJson(JSON.stringify(theirs));
    const box = root.querySelector<HTMLInputElement>('input[name=reduceMotion]');
    if (!box) throw new Error('no checkbox');
    box.checked = true;
    const size = [...root.querySelectorAll<HTMLInputElement>('input[name=displaySettings]')].find((i) => !i.checked);
    if (!size) throw new Error('no other size');
    size.checked = true;
    submit();
    await vi.waitFor(() => { expect(window.location.hash).toBe('#main'); });
    const r = await otherTab().load();
    expect(r.ok && r.value).toMatchObject({ displaySettings: Number(size.value), reduceMotion: true, highContrast: true });
  });
});
