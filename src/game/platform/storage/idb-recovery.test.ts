import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState } from '@core/index';
import { migrate } from '@core/menu-index';
import { DB_NAME, createIdbSaveStore, type ChannelLike } from './idb-save-store';
import { notify, onNotice, resetNotices } from './notices';
import { AHEAD_KEY, DAMAGED_KEY, SAVE_KEY, UNTIED_KEY, createMemoryStorage } from './save-store';

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetNotices();
});

function fakeChannel(): ChannelLike & { emit(data: unknown): void; posted: unknown[] } {
  const ls: ((e: { data: unknown }) => void)[] = [];
  return {
    posted: [],
    postMessage(m) {
      this.posted.push(m);
    },
    addEventListener: (_t, l) => void ls.push(l),
    close: () => undefined,
    emit: (data) => {
      for (const l of ls) l({ data });
    },
  };
}

describe('backup recovery', () => {
  /** Writes straight into the database, past the store's checks. */
  const damage = async (record: unknown, store: 'saves' | 'backups' = 'saves'): Promise<void> => {
    const d = await openDB(DB_NAME);
    await (store === 'saves' ? d.put(store, record, 'main') : d.add(store, record));
    d.close();
  };
  const stored = async (): Promise<unknown> => {
    const d = await openDB(DB_NAME);
    const v: unknown = await d.get('saves', 'main');
    d.close();
    return v;
  };

  it.each([['text', 'garbage'], ['a number', 7], ['a list', [1]], ['null', null]])(
    'reads a stored save that is %s from the newest backup, and leaves the record as it is',
    async (_name, record) => {
      const notices: string[] = [];
      const mirror = createMemoryStorage();
      const s = createIdbSaveStore(mirror, () => 5, { channel: null, notify: (m) => notices.push(m) });
      await s.save({ ...newEmptyState(), chapter: 3 });
      const mirrored = mirror.getItem(SAVE_KEY);
      await damage(record);
      // A backup that is not an object either must be passed over.
      await damage('junk', 'backups');
      const r = await s.load();
      expect(r.ok && r.value.chapter).toBe(3);
      expect(notices).toEqual([expect.stringContaining('backup')]);
      expect(await stored()).toEqual(record);
      expect(mirror.getItem(SAVE_KEY)).toBe(mirrored);
    },
  );

  it.each([['text', 'garbage'], ['a record that is not a save', { schemaVersion: 2, chapter: 'x' }]])(
    'sets an unreadable record (%s) aside before a new save replaces it',
    async (_name, record) => {
      const s = createIdbSaveStore(createMemoryStorage(), () => 5, { channel: null });
      const aside = async (): Promise<unknown> => {
        const d = await openDB(DB_NAME);
        const v: unknown = await d.get('meta', 'damaged');
        d.close();
        return v;
      };
      await s.save(newEmptyState());
      await s.save(newEmptyState());
      expect(await aside()).toBeUndefined();
      await damage(record);
      await s.save(newEmptyState());
      expect(await aside()).toEqual(record);
    },
  );

  it('reports a stored save that is not an object as corrupt when there is no backup', async () => {
    const s = createIdbSaveStore(createMemoryStorage(), () => 5, { channel: null });
    await s.load();
    await s.clear();
    await damage('garbage');
    const r = await s.load();
    expect(!r.ok && r.error.kind).toBe('corrupt');
    expect(await stored()).toBe('garbage');
  });

  it('restores the newest good backup when the stored save is corrupt, and says so', async () => {
    const notices: string[] = [];
    const s = createIdbSaveStore(createMemoryStorage(), () => 5, { channel: null, notify: (m) => notices.push(m) });
    await s.save({ ...newEmptyState(), chapter: 2 });
    await s.save({ ...newEmptyState(), chapter: 3 });
    // Corrupt the live record; the backups still hold the last good saves.
    const d = await openDB(DB_NAME);
    await d.put('saves', { schemaVersion: 1, chapter: 'garbage' }, 'main');
    d.close();
    const r = await s.load();
    expect(r.ok && r.value.chapter).toBe(3);
    expect(notices).toHaveLength(1);
    expect(notices[0]).toContain('backup');
    // The repaired save is now the live record.
    const again = await s.load();
    expect(again.ok && again.value.chapter).toBe(3);
    expect(notices).toHaveLength(1);
  });

  it('mirrors the restored backup into localStorage so menus read it', async () => {
    const notices: string[] = [];
    const mirror = createMemoryStorage();
    const s = createIdbSaveStore(mirror, () => 5, { channel: null, notify: (m) => notices.push(m) });
    await s.save({ ...newEmptyState(), chapter: 2 });
    await s.save({ ...newEmptyState(), chapter: 3 });
    const d = await openDB(DB_NAME);
    await d.put('saves', { schemaVersion: 2, garrison: 'x' }, 'main');
    d.close();
    mirror.setItem(SAVE_KEY, '{not json');
    const r = await s.load();
    expect(r.ok && r.value.chapter).toBe(3);
    expect(notices).toHaveLength(1);
    const m = migrate(JSON.parse(mirror.getItem(SAVE_KEY) ?? 'null'));
    expect(m.ok && m.value.chapter).toBe(3);
  });

  it('still returns the backup when the mirror write throws', async () => {
    const mirror = createMemoryStorage();
    const s = createIdbSaveStore(mirror, () => 5, { channel: null, notify: () => undefined });
    await s.save({ ...newEmptyState(), chapter: 4 });
    const d = await openDB(DB_NAME);
    await d.put('saves', { schemaVersion: 2, garrison: 'x' }, 'main');
    d.close();
    mirror.setItem = () => {
      throw new Error('quota');
    };
    const r = await s.load();
    expect(r.ok && r.value.chapter).toBe(4);
  });

  it('skips unusable backups and reports the error when none is good', async () => {
    const notices: string[] = [];
    const s = createIdbSaveStore(undefined, () => 5, { channel: null, notify: (m) => notices.push(m) });
    await s.save({ ...newEmptyState(), chapter: 1 });
    const d = await openDB(DB_NAME);
    await d.put('saves', { schemaVersion: 1, chapter: 'garbage' }, 'main');
    await d.clear('backups');
    await d.add('backups', { schemaVersion: 1, chapter: 'bad' });
    d.close();
    const r = await s.load();
    expect(r.ok).toBe(false);
    expect(notices).toEqual([]);
  });
});

describe('cross-tab guard', () => {
  it('announces a save and warns when another tab saved', async () => {
    const notices: string[] = [];
    const ch = fakeChannel();
    const s = createIdbSaveStore(createMemoryStorage(), () => 9, { channel: ch, notify: (m) => notices.push(m) });
    await s.save(newEmptyState());
    expect(ch.posted).toEqual([{ type: 'saved', savedAt: 9, from: expect.any(String) as string }]);
    const own = ch.posted[0];
    ch.emit(own);
    expect(notices).toEqual([]);
    expect(notices).toEqual([]);
    ch.emit({ type: 'saved', savedAt: 10 });
    expect(notices[0]).toContain('another tab');
    ch.emit({ type: 'other' });
    ch.emit(null);
    expect(notices).toHaveLength(1);
  });
});

describe('notices', () => {
  it('queues until a listener exists, then delivers and dedupes', () => {
    notify('a');
    notify('a');
    const seen = vi.fn();
    const off = onNotice(seen);
    expect(seen).toHaveBeenCalledTimes(1);
    notify('b');
    expect(seen).toHaveBeenLastCalledWith('b');
    off();
    notify('c');
    expect(seen).toHaveBeenCalledTimes(2);
  });
});

describe('backup recovery edge cases', () => {
  it('still returns the good backup when writing it back to saves throws', async () => {
    const s = createIdbSaveStore(createMemoryStorage(), () => 5, { channel: null, notify: () => undefined });
    await s.save({ ...newEmptyState(), chapter: 3 });
    const d = await openDB(DB_NAME);
    await d.put('saves', { schemaVersion: 2, garrison: 'x' }, 'main');
    d.close();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    try {
      const r = await s.load();
      expect(r.ok && r.value.chapter).toBe(3);
      expect(warn).toHaveBeenCalled();
    } finally {
      put.mockRestore();
      warn.mockRestore();
    }
  });

  it('loads the newest backup when saves is missing and the mirror is empty', async () => {
    const mirror = createMemoryStorage();
    const s = createIdbSaveStore(mirror, () => 5, { channel: null, notify: () => undefined });
    await s.save({ ...newEmptyState(), chapter: 2 });
    await s.save({ ...newEmptyState(), chapter: 3 });
    const d = await openDB(DB_NAME);
    await d.delete('saves', 'main');
    d.close();
    mirror.removeItem(SAVE_KEY);
    const r = await s.load();
    expect(r.ok && r.value.chapter).toBe(3);
  });

  /** A backup of chapter 3 saved at 50, no live record, and `copy` in localStorage. */
  const recordGone = async (copy: string, mark?: readonly [string, string]) => {
    const mirror = createMemoryStorage();
    const s = createIdbSaveStore(mirror, () => 50, { channel: null, notify: () => undefined });
    await s.save({ ...newEmptyState(), chapter: 3 });
    const d = await openDB(DB_NAME);
    await d.delete('saves', 'main');
    d.close();
    mirror.setItem(SAVE_KEY, copy);
    if (mark) mirror.setItem(...mark);
    return { mirror, s };
  };
  const copyAt = (savedAt: number): string => JSON.stringify({ ...newEmptyState(), chapter: 1, savedAt });

  it.each<[string, string, (readonly [string, string])?]>([
    ['was begun from nothing while the database did not answer', copyAt(100), [UNTIED_KEY, 'yes']],
    ['is older', copyAt(10)],
    ['cannot be read', '{"chapter":', [AHEAD_KEY, 'saved']],
  ])('with no live record, loads the backup over a copy that %s', async (_name, copy, mark) => {
    const { s } = await recordGone(copy, mark);
    const r = await s.load();
    expect(r.ok && r.value.chapter).toBe(3);
  });

  it('keeps the text of an unreadable copy that a backup replaces', async () => {
    const { mirror, s } = await recordGone('{"chapter":');
    await s.load();
    expect(mirror.getItem(DAMAGED_KEY)).toBe('{"chapter":');
  });

  it.each([['newer', 100], ['as new', 50]])('with no live record, loads a copy that is %s than the backup', async (_name, at) => {
    const { s } = await recordGone(copyAt(at));
    const r = await s.load();
    expect(r.ok && r.value.chapter).toBe(1);
  });

  it('with no live record, leaves a copy from a newer version of the game alone', async () => {
    const copy = JSON.stringify({ ...newEmptyState(), schemaVersion: 99 });
    const { mirror, s } = await recordGone(copy);
    const r = await s.load();
    expect(!r.ok && r.error.kind).toBe('future-version');
    expect(mirror.getItem(SAVE_KEY)).toBe(copy);
  });
});
