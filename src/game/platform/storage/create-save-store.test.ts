import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_PREVIEW } from '../arcade-setting';
import { SAVE_IN_MEMORY_ONLY, createSaveStore } from './create-save-store';
import { onNotice, resetNotices } from './notices';
import { SAVE_KEY, createMemoryStorage } from './save-store';

afterEach(() => vi.unstubAllGlobals());

describe('createSaveStore', () => {
  it('falls back to an in-memory store when neither IndexedDB nor localStorage exist', async () => {
    vi.stubGlobal('indexedDB', undefined);
    vi.stubGlobal('localStorage', undefined);
    const s = createSaveStore(() => 7);
    const r = await s.load();
    expect(r.ok && r.value.schemaVersion).toBe(2);
  });

  it('says a write to the in-memory store is not saved, and still accepts it', async () => {
    vi.stubGlobal('indexedDB', undefined);
    vi.stubGlobal('localStorage', undefined);
    resetNotices();
    const seen: string[] = [];
    const off = onNotice((m) => seen.push(m));
    const s = createSaveStore(() => 7);
    const r = await s.load();
    if (!r.ok) throw new Error('load failed');
    expect(seen).toEqual([]);
    expect((await s.save(r.value)).ok).toBe(true);
    expect((await s.importJson(JSON.stringify(r.value))).ok).toBe(true);
    expect((await s.importJson('not json')).ok).toBe(false);
    expect(seen).toEqual([SAVE_IN_MEMORY_ONLY, SAVE_IN_MEMORY_ONLY]);
    off();
  });

  it('gives every screen the same in-memory save when storage is blocked', async () => {
    vi.stubGlobal('indexedDB', undefined);
    vi.stubGlobal('localStorage', undefined);
    const writer = createSaveStore(() => 7);
    const r = await writer.load();
    if (!r.ok) throw new Error('load failed');
    expect((await writer.save({ ...r.value, tourClears: 4 })).ok).toBe(true);
    const read = await createSaveStore(() => 8).load();
    expect(read.ok && read.value.tourClears).toBe(4);
  });

  it('uses localStorage (no IndexedDB) and reads an existing save from it', async () => {
    const mem = createMemoryStorage();
    vi.stubGlobal('indexedDB', undefined);
    vi.stubGlobal('localStorage', mem);
    const seen: string[] = [];
    resetNotices();
    const off = onNotice((m) => seen.push(m));
    const first = createSaveStore(() => 11);
    const loaded = await first.load();
    if (!loaded.ok) throw new Error('load failed');
    const saved = await first.save(loaded.value);
    expect(saved.ok && saved.value.savedAt).toBe(11);
    expect(mem.getItem(SAVE_KEY)).not.toBeNull();
    // A second store over the same storage sees the same save.
    const again = await createSaveStore(() => 12).load();
    expect(again.ok && again.value.savedAt).toBe(11);
    expect(seen).toEqual([]);
    off();
  });
});

describe('ARCADE_PREVIEW', () => {
  it('keeps the retired settings key stable so old saves still round-trip', () => {
    expect(ARCADE_PREVIEW).toBe('arcadePreview');
  });
});
