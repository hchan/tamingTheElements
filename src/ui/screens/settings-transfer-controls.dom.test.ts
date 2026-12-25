// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SaveV2 } from '@core/menu-index';
import { createLocalSaveStore } from '../../game/platform/storage/local-save-store';
import { createMemoryStorage, type SaveStore } from '../../game/platform/storage/save-store';
import { transferControls } from './settings-sections';

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

async function freshSave(): Promise<SaveV2> {
  const r = await createLocalSaveStore(createMemoryStorage(), () => 42).load();
  if (!r.ok) throw new Error('fresh save failed');
  return r.value;
}

function stubStore(save: SaveV2): SaveStore {
  return {
    load: () => Promise.resolve({ ok: true, value: save }),
    save: () => Promise.resolve({ ok: true, value: save }),
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true, value: JSON.stringify(save) }),
    importJson: () => Promise.resolve({ ok: true, value: save }),
  };
}

describe('transferControls', () => {
  it('shows the notice in the status line', async () => {
    const box = transferControls(stubStore(await freshSave()), () => undefined, 'Save imported.');
    document.body.append(box);
    expect(box.querySelector('.settingsStatus')?.textContent).toBe('Save imported.');
  });

  it('calls onImported with the saved result after a confirmed import', async () => {
    const save = await freshSave();
    const onImported = vi.fn();
    const box = transferControls(stubStore(save), onImported);
    document.body.append(box);
    const input = box.querySelector<HTMLInputElement>('input[type=file]');
    if (!input) throw new Error('no file input');
    const file = new File([JSON.stringify(save)], 'save.json', { type: 'application/json' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      expect(document.querySelector('[role=alertdialog]')).not.toBeNull();
    });
    expect(onImported).not.toHaveBeenCalled();
    document.querySelector<HTMLButtonElement>('#askAction')?.click();
    await vi.waitFor(() => {
      expect(onImported).toHaveBeenCalledTimes(1);
    });
    expect(onImported).toHaveBeenCalledWith(save);
    expect(box.querySelector('.settingsStatus')?.textContent).toBe('');
  });
});
