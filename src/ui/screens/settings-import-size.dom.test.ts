// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import { createLocalSaveStore } from '../../game/platform/storage/local-save-store';
import { createMemoryStorage } from '../../game/platform/storage/save-store';
import { MAX_SAVE_BYTES, buildExport } from '../../game/platform/storage/export-import';
import { transferControls } from './settings-sections';

afterEach(() => { document.body.replaceChildren(); });

function pick(size: number, read: () => Promise<string>): () => string {
  const box = transferControls(createLocalSaveStore(createMemoryStorage(), () => 1), () => undefined);
  document.body.append(box);
  const input = box.querySelector<HTMLInputElement>('input[type=file]');
  if (!input) throw new Error('no file input');
  Object.defineProperty(input, 'files', { value: [{ size, text: read }], configurable: true });
  input.dispatchEvent(new Event('change'));
  return () => box.querySelector('.settingsStatus')?.textContent ?? '';
}

describe('Import save: a huge file', () => {
  it('is refused without being read, so the page cannot freeze on it', async () => {
    const read = vi.fn(() => Promise.resolve(''));
    const status = pick(MAX_SAVE_BYTES + 1, read);
    await vi.waitFor(() => { expect(status()).toBe('This file is far too big to be a save, so it was not opened.'); });
    expect(read).not.toHaveBeenCalled();
  });

  it('a file at the limit is still read', async () => {
    const read = vi.fn(() => Promise.resolve('{'));
    const status = pick(MAX_SAVE_BYTES, read);
    await vi.waitFor(() => { expect(status()).toContain('damaged'); });
    expect(read).toHaveBeenCalledOnce();
  });

  it('a far fuller save than the game makes is well under the limit', () => {
    const garrison = Array.from({ length: 60 }, (_, i) => ({ id: `hero-${String(i)}-${'x'.repeat(40)}`, experience: 999_999_999, characterName: 'Fiara', createdTime: 1e13, lastModifiedTime: 1e13 }));
    expect(buildExport({ ...newEmptyState(), garrison }).text.length * 10).toBeLessThan(MAX_SAVE_BYTES);
  });
});
