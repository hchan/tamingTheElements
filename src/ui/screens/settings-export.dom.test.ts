// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import type { SaveStore } from '../../game/platform/storage/save-store';
import { setSavedPrefs } from '../../game/platform/a11y/prefs';
import { settingsScreen } from './settings';
import type { Screen } from './screen';
import { flush } from './settings-kit';
import { transferControls } from './settings-sections';

type ExportResult = ReturnType<SaveStore['exportJson']>;

function fakeStore(exportJson: () => ExportResult): SaveStore {
  const base = newEmptyState();
  return {
    load: () => Promise.resolve({ ok: true as const, value: base }),
    save: (s) => Promise.resolve({ ok: true as const, value: s }),
    clear: () => Promise.resolve(),
    exportJson,
    importJson: () => Promise.resolve({ ok: true as const, value: base }),
  };
}

let screen: Screen | undefined;
let root: HTMLElement;
const download = vi.hoisted(() => vi.fn());
vi.mock('../../game/platform/object-url', () => ({ downloadText: download }));
beforeEach(() => {
  download.mockClear();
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

async function clickExport(store: SaveStore): Promise<string> {
  screen = settingsScreen(store);
  screen.mount(root);
  await flush();
  const btn = [...root.querySelectorAll<HTMLButtonElement>('.settingsTransfer button')].find(
    (b) => b.textContent === 'Export save',
  );
  if (!btn) throw new Error('no Export save button');
  btn.click();
  await flush();
  return root.querySelector('.settingsTransfer [role=status]')?.textContent ?? '';
}

describe('settings export status (DOM)', () => {
  it('a successful export downloads once and shows "Exported <filename>"', async () => {
    const status = await clickExport(fakeStore(() => Promise.resolve({ ok: true as const, value: JSON.stringify(newEmptyState()) })));
    expect(status).toMatch(/^Exported \S+\.json$/);
    expect(download).toHaveBeenCalledTimes(1);
  });

  it('a failed read shows the error text and downloads nothing', async () => {
    const status = await clickExport(
      fakeStore(() => Promise.resolve({ ok: false as const, error: { kind: 'corrupt', message: 'bad bytes' } } as Awaited<ExportResult>)),
    );
    expect(status).not.toBe('');
    expect(status).not.toMatch(/^Exported/);
    expect(download).not.toHaveBeenCalled();
  });

  it('a thrown error shows "Export failed: ..." and downloads nothing', async () => {
    const status = await clickExport(fakeStore(() => Promise.reject(new Error('disk gone'))));
    expect(status).toBe('Export failed: disk gone');
    expect(download).not.toHaveBeenCalled();
  });
});

describe('transfer controls local-only note (DOM)', () => {
  const store = fakeStore(() => Promise.resolve({ ok: true as const, value: '{}' }));
  it('tells players what does not travel with Export save, outside the status line', () => {
    const box = transferControls(store, () => undefined);
    expect(box.textContent).toContain('stay on this device');
    expect(box.querySelector('[role=status]')?.textContent).toBe('');
  });
  it('names every choice kept outside the save', () => {
    const text = transferControls(store, () => undefined).textContent;
    for (const kept of ['finished lessons', 'Online name', 'chat settings', 'on-screen buttons', 'saved replays']) expect(text).toContain(kept);
  });
  it('does not say they stay on the device when the browser blocks storage', () => {
    vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    });
    const text = transferControls(store, () => undefined).textContent;
    vi.restoreAllMocks();
    expect(text).toContain('Not in the export');
    expect(text).not.toContain('stay on this device');
  });
  it('the import-only recovery control has no note', () => {
    expect(transferControls(store, () => undefined, '', false).textContent).not.toContain('stay on this device');
  });
});
