// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import type { SaveStore } from '../../game/platform/storage/save-store';
import { setSavedPrefs } from '../../game/platform/a11y/prefs';
import { settingsScreen } from './settings';
import type { Screen } from './screen';
import { flush } from './settings-kit';

function fakeStore(imports: SaveV2[], base: SaveV2 = newEmptyState()): SaveStore {
  return {
    load: () => Promise.resolve({ ok: true as const, value: base }),
    save: (s) => Promise.resolve({ ok: true as const, value: s }),
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true as const, value: '{}' }),
    importJson: (text) => {
      const v = (JSON.parse(text) as { data?: SaveV2 }).data ?? base;
      imports.push(v);
      return Promise.resolve({ ok: true as const, value: v });
    },
  };
}

const envelope = (): string =>
  JSON.stringify({ format: 'tte-save', schemaVersion: 1, savedAt: 1, data: newEmptyState() });

let screen: Screen | undefined;
let root: HTMLElement;
beforeEach(() => {
  localStorage.clear();
  window.location.hash = '';
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  vi.unstubAllGlobals();
  setSavedPrefs({});
  document.body.replaceChildren();
  document.documentElement.removeAttribute('style');
});

async function pickFile(
  confirm: boolean,
  text: string,
  base?: SaveV2,
): Promise<{ status: string; imports: SaveV2[]; store: SaveStore }> {
  const imports: SaveV2[] = [];
  const store = fakeStore(imports, base);
  const native = vi.fn(() => !confirm);
  vi.stubGlobal('confirm', native);
  screen = settingsScreen(store);
  screen.mount(root);
  await flush();
  const input = root.querySelector<HTMLInputElement>('input[type=file]');
  root.querySelector<HTMLElement>('.settingsTransfer button:nth-of-type(2)')?.focus();
  if (!input) throw new Error('no file input');
  Object.defineProperty(input, 'files', { value: [{ text: () => Promise.resolve(text) }], configurable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  const answer = document.querySelector<HTMLButtonElement>(confirm ? '#askAction' : '#askSafe');
  answer?.click();
  await flush();
  expect(native).not.toHaveBeenCalled();
  return { status: root.querySelector('.settingsTransfer [role=status]')?.textContent ?? '', imports, store };
}

describe('settings import status (DOM)', () => {
  it('confirmed import persists and shows "Save imported."', async () => {
    const r = await pickFile(true, envelope());
    expect(r.imports).toHaveLength(1);
    await vi.waitFor(() => { expect(root.querySelector('.settingsTransfer [role=status]')?.textContent).toBe('Save imported.'); });
  });

  it('brings "Save imported." into view, and writes it after the line is on the page so it is read out', async () => {
    const seen: [string, string | null][] = [];
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (this: HTMLElement) {
      seen.push([this.className, this.textContent]);
    });
    await pickFile(true, envelope());
    expect(seen).toEqual([['settingsStatus', '']]);
    await vi.waitFor(() => { expect(root.querySelector('.settingsTransfer [role=status]')?.textContent).toBe('Save imported.'); });
    scroll.mockRestore();
  });

  it('keeps keyboard focus on the heading after the form re-renders', async () => {
    await pickFile(true, envelope());
    const heading = root.querySelector('h1');
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toBe(heading);
  });

  it('declined overwrite shows "Import cancelled." and persists nothing', async () => {
    const r = await pickFile(false, envelope());
    expect(r.imports).toHaveLength(0);
    expect(r.status).toBe('Import cancelled.');
  });

  it('a save with an unknown character shows "The save file is invalid" and leaves the chapter unchanged', async () => {
    const current: SaveV2 = { ...newEmptyState(), chapter: 3 };
    const bad: SaveV2 = {
      ...newEmptyState(),
      chapter: 5,
      garrison: [{ id: 'g1', experience: 0, characterName: 'Not A Real Hero' }],
    };
    const text = JSON.stringify({ format: 'tte-save', schemaVersion: 2, savedAt: 1, data: bad });
    const r = await pickFile(true, text, current);
    const status = root.querySelector('.settingsTransfer .settingsStatus')?.textContent ?? '';
    expect(status).toContain('The save file is invalid');
    expect(status).toContain('unknown character');
    expect(r.imports).toHaveLength(0);
    const loaded = await r.store.load();
    expect(loaded.ok && loaded.value.chapter).toBe(3);
  });
});
