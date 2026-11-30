// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import type { SaveStore } from '../../game/platform/storage/save-store';
import { setSavedPrefs } from '../../game/platform/a11y/prefs';
import { settingsScreen } from './settings';
import type { Screen } from './screen';

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
};

function fakeStore(imports: SaveV2[]): SaveStore {
  const base = newEmptyState();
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

async function pickFile(confirm: boolean, text: string): Promise<{ status: string; imports: SaveV2[] }> {
  const imports: SaveV2[] = [];
  vi.stubGlobal('confirm', () => confirm);
  screen = settingsScreen(fakeStore(imports));
  screen.mount(root);
  await flush();
  const input = root.querySelector<HTMLInputElement>('input[type=file]');
  if (!input) throw new Error('no file input');
  Object.defineProperty(input, 'files', { value: [{ text: () => Promise.resolve(text) }], configurable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  return { status: root.querySelector('.settingsTransfer [role=status]')?.textContent ?? '', imports };
}

describe('settings import status (DOM)', () => {
  it('confirmed import persists and shows "Save imported."', async () => {
    const r = await pickFile(true, envelope());
    expect(r.imports).toHaveLength(1);
    expect(r.status).toBe('Save imported.');
  });

  it('declined overwrite shows "Import cancelled." and persists nothing', async () => {
    const r = await pickFile(false, envelope());
    expect(r.imports).toHaveLength(0);
    expect(r.status).toBe('Import cancelled.');
  });
});
