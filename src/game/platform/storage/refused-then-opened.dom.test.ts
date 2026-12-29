/**
 * One visit the browser refuses the database, so saves go to localStorage alone; on a later visit it opens again and
 * still holds the older record. What was saved (or cleared) in between must win.
 */
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import { SAVE_NOT_ANSWERING, createSaveStore } from './create-save-store';
import { OPEN_WAIT_MS } from './idb-save-store';
import { onNotice, resetNotices } from './notices';
import { SAVE_KEY, type SaveStore } from './save-store';

/** The database on disk, kept from visit to visit. */
let disk: IDBFactory;
let clock: number;

/** A new page load. `refuse` names the error `open` throws; without it the database opens. */
function visit(refuse?: string): SaveStore {
  globalThis.indexedDB = {
    open: (name: string, version?: number) => {
      if (refuse) throw new DOMException('refused', refuse);
      return disk.open(name, version);
    },
  } as unknown as IDBFactory;
  return createSaveStore(() => clock);
}

const at = (chapter: number) => ({ ...newEmptyState(), chapter });

async function chapterOf(s: SaveStore): Promise<number | string> {
  const r = await s.load();
  return r.ok ? r.value.chapter : r.error.kind;
}

async function onDisk<T>(run: (d: Awaited<ReturnType<typeof openDB>>) => Promise<T>): Promise<T> {
  globalThis.indexedDB = disk;
  const d = await openDB('tte');
  try {
    return await run(d);
  } finally {
    d.close();
  }
}

const backupChapters = (): Promise<unknown[]> =>
  onDisk(async (d) => (await d.getAll('backups')).map((b: { chapter: number }) => b.chapter));

beforeEach(async () => {
  disk = new IDBFactory();
  clock = 1000;
  localStorage.clear();
  resetNotices();
  // The record the player already has.
  expect((await visit().save(at(1))).ok).toBe(true);
});
afterEach(() => {
  localStorage.clear();
  globalThis.indexedDB = new IDBFactory();
});

describe.each(['SecurityError', 'InvalidStateError'])('after a visit refused with %s', (refusal) => {
  it('keeps the progress saved during it, even with the clock set back', async () => {
    clock = 5;
    expect((await visit(refusal).save(at(4))).ok).toBe(true);
    clock = 2000;
    const s = visit();
    expect(await chapterOf(s)).toBe(4);
    expect(await chapterOf(visit())).toBe(4);
    expect(await backupChapters()).toEqual([1, 4]);
  });

  it('builds the next save on it when saving comes before loading', async () => {
    await visit(refusal).save(at(4));
    const r = await visit().save(at(1), (stored) => ({ ...stored, tourClears: 2 }));
    expect(r.ok && [r.value.chapter, r.value.tourClears]).toEqual([4, 2]);
  });

  it('keeps an imported save', async () => {
    expect((await visit(refusal).importJson(JSON.stringify(at(5)))).ok).toBe(true);
    const exported = await visit().exportJson();
    expect(exported.ok && exported.value).toContain('"chapter": 5');
  });

  it('never brings back a save cleared during it', async () => {
    await visit(refusal).clear();
    expect(await chapterOf(visit())).toBe(0);
    expect(await backupChapters()).toEqual([]);
  });

  it('keeps only the new game started after clearing during it', async () => {
    const s = visit(refusal);
    await s.clear();
    await s.save(at(2));
    expect(await chapterOf(visit())).toBe(2);
    expect(await backupChapters()).toEqual([2]);
  });

  it('leaves the record alone when nothing was saved during it', async () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...at(0), savedAt: 9999 }));
    expect((await visit(refusal).load()).ok).toBe(true);
    expect(await chapterOf(visit())).toBe(1);
  });
});

it('a tab whose database is open builds on what a refused tab saved', async () => {
  const open = visit();
  expect(await chapterOf(open)).toBe(1);
  await visit('SecurityError').save(at(4));
  globalThis.indexedDB = disk;
  const r = await open.save(at(1), (stored) => stored);
  expect(r.ok && r.value.chapter).toBe(4);
});

it('takes a save made while indexedDB was missing altogether', async () => {
  (globalThis as { indexedDB?: IDBFactory }).indexedDB = undefined;
  await createSaveStore(() => clock).save(at(4));
  expect(await chapterOf(visit())).toBe(4);
});

it('never brings back a save cleared while the database had a passing fault', async () => {
  await visit('UnknownError').clear();
  expect(await chapterOf(visit())).toBe(0);
});

it('never writes over the record of a newer version of the game', async () => {
  const newer = { ...at(7), schemaVersion: 99 };
  await onDisk((d) => d.put('saves', newer, 'main'));
  await visit('SecurityError').save(at(4));
  expect(await chapterOf(visit())).toBe('future-version');
  expect(await onDisk((d) => d.get('saves', 'main'))).toEqual(newer);
});

it('does not forget a newer database when its old page clears', async () => {
  await visit('VersionError').clear();
  expect(await chapterOf(visit())).toBe(1);
});

/** A page load whose `open` says nothing until `answer()` is called. */
function silentVisit(): { store: SaveStore; answer: () => void; connection: () => IDBDatabase } {
  let answer: () => void = () => undefined;
  const held = new Promise<void>((resolve) => { answer = resolve; });
  let request: IDBOpenDBRequest | undefined;
  globalThis.indexedDB = {
    open: (name: string, version?: number) => {
      const req = disk.open(name, version);
      const add = req.addEventListener.bind(req);
      req.addEventListener = ((type: string, listener: (e: Event) => void) => {
        add(type, type === 'success' ? (e: Event) => { void held.then(() => { listener(e); }); } : listener);
      }) as typeof req.addEventListener;
      request = req;
      return req;
    },
  } as unknown as IDBFactory;
  return {
    store: createSaveStore(() => clock),
    answer,
    connection: () => {
      if (!request) throw new Error('never opened');
      return request.result;
    },
  };
}

describe('an indexedDB.open that never answers', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('falls back to the localStorage copy after a wait, and a late answer changes nothing', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    clock = 2000;
    const page = silentVisit();
    let loaded: number | string | undefined;
    void chapterOf(page.store).then((c) => { loaded = c; });
    await vi.advanceTimersByTimeAsync(OPEN_WAIT_MS - 1);
    expect(loaded).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    await vi.waitFor(() => { expect(loaded).toBe(1); });
    expect((await page.store.save(at(4))).ok).toBe(true);
    const close = vi.spyOn(page.connection(), 'close');
    page.answer();
    await vi.waitFor(() => { expect(close).toHaveBeenCalled(); });
    expect(await chapterOf(page.store)).toBe(4);
    vi.useRealTimers();
    expect(await chapterOf(visit())).toBe(4);
    expect(await backupChapters()).toEqual([1, 4]);
  });
});

describe('an indexedDB.open that never answers, with no localStorage copy', () => {
  beforeEach(() => { localStorage.clear(); });
  afterEach(() => { vi.useRealTimers(); });

  /** A silent page: `run` is started, the page gives up on the database, and `run` finishes on localStorage. */
  async function gaveUp(run: (s: SaveStore) => Promise<{ ok: boolean }>): Promise<void> {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const done = run(silentVisit().store);
    await vi.advanceTimersByTimeAsync(OPEN_WAIT_MS);
    expect((await done).ok).toBe(true);
    vi.useRealTimers();
  }

  it('does not write the empty game it showed over the real record', async () => {
    await gaveUp((s) => s.save(at(0)));
    expect(await chapterOf(visit())).toBe(1);
    expect(await backupChapters()).toEqual([1]);
  });

  it('nor after a second such visit, silent or refused', async () => {
    await gaveUp((s) => s.save(at(0)));
    await gaveUp((s) => s.save(at(2)));
    await visit('SecurityError').save(at(3));
    expect(await chapterOf(visit())).toBe(1);
  });

  it('prefers a backup to that copy when the record is damaged', async () => {
    clock = 2000;
    await gaveUp((s) => s.save(at(0)));
    await onDisk((d) => d.put('saves', 'junk', 'main'));
    expect(await chapterOf(visit())).toBe(1);
  });

  it('still gives an empty database the save made during it', async () => {
    disk = new IDBFactory();
    await gaveUp((s) => s.save(at(4)));
    expect(await chapterOf(visit())).toBe(4);
    localStorage.clear();
    expect(await chapterOf(visit())).toBe(4);
  });

  it('still keeps a save imported during it', async () => {
    await gaveUp((s) => s.importJson(JSON.stringify(at(5))));
    expect(await chapterOf(visit())).toBe(5);
  });

  it('tells the player, once', async () => {
    const said: string[] = [];
    onNotice((m) => said.push(m));
    await gaveUp(async (s) => {
      await s.load();
      return s.load();
    });
    expect(said).toEqual([SAVE_NOT_ANSWERING]);
  });
});
