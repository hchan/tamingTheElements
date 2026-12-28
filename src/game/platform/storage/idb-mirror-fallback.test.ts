// The localStorage copy against the real IndexedDB store, when the database record cannot be read.
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { newEmptyState } from '@core/menu-index';
import { beforeEach, describe, expect, it } from 'vitest';
import { createIdbSaveStore } from './idb-save-store';
import { resetNotices } from './notices';
import { DAMAGED_KEY, SAVE_KEY, createMemoryStorage } from './save-store';

/** Not a save at all. */
const NOT_A_SAVE = 'garbage';
/** Neither a chapter nor a list of heroes: nothing to repair. */
const BEYOND_REPAIR = { schemaVersion: 2, chapter: 'x' };

const save = (chapter: number, savedAt: number) => ({ ...newEmptyState(), chapter, savedAt });

/** Repairable, but progress is lost. */
const LOSSY = save(99, 50);

async function damage(record: unknown, backups: unknown[]): Promise<void> {
  const d = await openDB('tte');
  await d.put('saves', record, 'main');
  await d.clear('backups');
  for (const b of backups) await d.add('backups', b);
  d.close();
}

const storeOn = (mirror: ReturnType<typeof createMemoryStorage>) =>
  createIdbSaveStore(mirror, () => 100, { channel: null, notify: () => undefined });

/** A store whose database holds `record` and `backups`, with `copy` as the localStorage text. */
async function setUp(record: unknown, backups: unknown[], copy: string) {
  const mirror = createMemoryStorage();
  const s = storeOn(mirror);
  await s.save(newEmptyState()); // creates the database
  await damage(record, backups);
  mirror.setItem(SAVE_KEY, copy);
  return { s, mirror };
}

async function chapterOf(s: ReturnType<typeof storeOn>): Promise<number | string> {
  const r = await s.load();
  return r.ok ? r.value.chapter : r.error.kind;
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetNotices();
});

describe('a damaged database record with a healthy localStorage copy', () => {
  it.each([
    ['not a save', NOT_A_SAVE],
    ['beyond repair', BEYOND_REPAIR],
  ])('loads the copy when the record is %s and no backup can be read', async (_, record) => {
    const { s } = await setUp(record, ['junk'], JSON.stringify(save(3, 20)));
    expect(await chapterOf(s)).toBe(3);
  });

  it('takes a copy no older than a partly lost record when there is no backup', async () => {
    const { s } = await setUp(LOSSY, [], JSON.stringify(save(3, 50)));
    expect(await chapterOf(s)).toBe(3);
  });

  it('repairs a partly lost record rather than take a copy older than it', async () => {
    const { s } = await setUp(LOSSY, [], JSON.stringify(save(3, 20)));
    expect(await chapterOf(s)).toBe(0);
  });

  it.each([
    ['not a save', NOT_A_SAVE],
    ['partly lost', LOSSY],
  ])('takes the newer copy over an older backup when the record is %s', async (_, record) => {
    const { s } = await setUp(record, [save(1, 10)], JSON.stringify(save(3, 20)));
    expect(await chapterOf(s)).toBe(3);
  });

  it.each([
    ['not a save', NOT_A_SAVE],
    ['partly lost', LOSSY],
  ])('keeps the newer backup over a stale copy when the record is %s', async (_, record) => {
    const { s } = await setUp(record, [save(4, 30)], JSON.stringify(save(3, 20)));
    expect(await chapterOf(s)).toBe(4);
  });
});

describe('a localStorage copy that cannot be read either', () => {
  it.each(['{not json', JSON.stringify(BEYOND_REPAIR)])('is set aside before a new save replaces it: %s', async (copy) => {
    const { s, mirror } = await setUp(NOT_A_SAVE, [], copy);
    expect(await chapterOf(s)).toBe('corrupt');
    expect((await s.save(newEmptyState())).ok).toBe(true);
    expect(mirror.getItem(DAMAGED_KEY)).toBe(copy);
  });

  it('is set aside when it was the only save there was', async () => {
    const mirror = createMemoryStorage({ [SAVE_KEY]: '{not json' });
    const s = storeOn(mirror);
    expect(await chapterOf(s)).toBe('corrupt');
    await s.save(newEmptyState());
    expect(mirror.getItem(DAMAGED_KEY)).toBe('{not json');
  });

  it('is left where it is when it cannot be set aside', async () => {
    const { s, mirror } = await setUp(NOT_A_SAVE, [], '{not json');
    const set = mirror.setItem.bind(mirror);
    mirror.setItem = (k, v) => {
      if (k === DAMAGED_KEY) throw new Error('quota');
      set(k, v);
    };
    expect((await s.save(newEmptyState())).ok).toBe(true);
    expect(mirror.getItem(SAVE_KEY)).toBe('{not json');
  });

  it('a readable copy is replaced without being set aside', async () => {
    const mirror = createMemoryStorage({ [SAVE_KEY]: JSON.stringify(save(2, 5)) });
    await storeOn(mirror).save(save(3, 0));
    expect(mirror.getItem(DAMAGED_KEY)).toBeNull();
  });
});
