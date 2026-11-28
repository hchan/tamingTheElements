import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_PREVIEW } from '../arcade-setting';
import { createSaveStore } from './create-save-store';
import { SAVE_KEY, createMemoryStorage } from './save-store';

afterEach(() => vi.unstubAllGlobals());

describe('createSaveStore', () => {
  it('falls back to an in-memory store when neither IndexedDB nor localStorage exist', async () => {
    vi.stubGlobal('indexedDB', undefined);
    vi.stubGlobal('localStorage', undefined);
    const s = createSaveStore(() => 7);
    const r = await s.load();
    expect(r.ok && r.value.schemaVersion).toBe(1);
  });

  it('uses localStorage (no IndexedDB) and reads an existing save from it', async () => {
    const mem = createMemoryStorage();
    vi.stubGlobal('indexedDB', undefined);
    vi.stubGlobal('localStorage', mem);
    const first = createSaveStore(() => 11);
    const loaded = await first.load();
    if (!loaded.ok) throw new Error('load failed');
    const saved = await first.save(loaded.value);
    expect(saved.ok && saved.value.savedAt).toBe(11);
    expect(mem.getItem(SAVE_KEY)).not.toBeNull();
    // A second store over the same storage sees the same save.
    const again = await createSaveStore(() => 12).load();
    expect(again.ok && again.value.savedAt).toBe(11);
  });
});

describe('ARCADE_PREVIEW', () => {
  it('keeps the retired settings key stable so old saves still round-trip', () => {
    expect(ARCADE_PREVIEW).toBe('arcadePreview');
  });
});
