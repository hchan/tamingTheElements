/** A second tab reopens the World Tour between another tab's commit of a win and that tab hearing of it. */
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { describe, expect, it } from 'vitest';
import type { Rebase, Result, SaveStore, StorageAdapter } from '../platform/storage/save-store';
import { finishPendingTourClear, recordTourClear } from './tour-clears';

const settle = async (): Promise<void> => { for (let i = 0; i < 40; i++) await Promise.resolve(); };

/** One save and one localStorage behind every tab; each read, transaction and reply waits to be released. */
function world() {
  let save: SaveV2 = { ...newEmptyState(), createdTime: 100 };
  const map = new Map<string, string>();
  const reads: (() => void)[] = [];
  const writes: ((refuse: boolean) => void)[] = [];
  const replies: (() => void)[] = [];
  const marks: StorageAdapter = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
  const store = {
    load: () => new Promise<Result<SaveV2>>((done) => { reads.push(() => { done({ ok: true, value: save }); }); }),
    save: (state: SaveV2, rebase?: Rebase) => new Promise<Result<SaveV2>>((done) => {
      writes.push((refuse) => {
        const next = rebase ? rebase(save) : state;
        if (!refuse) save = next;
        replies.push(() => { done(refuse ? { ok: false, error: { kind: 'storage', message: 'full' } } : { ok: true, value: next }); });
      });
    }),
  } as unknown as SaveStore;
  const read = async (): Promise<void> => { reads.shift()?.(); await settle(); };
  const commit = async (refuse = false, at = 0): Promise<void> => { writes.splice(at, 1)[0]?.(refuse); await settle(); };
  const reply = async (at = 0): Promise<void> => { replies.splice(at, 1)[0]?.(); await settle(); };
  const drain = async (): Promise<void> => {
    while (reads.length + writes.length + replies.length > 0) {
      if (reads.length) await read();
      else if (writes.length) await commit();
      else await reply();
    }
  };
  const win = async (): Promise<void> => { void recordTourClear(store, marks); await settle(); };
  const visit = async (): Promise<void> => { void finishPendingTourClear(store, marks); await settle(); };
  return { win, visit, read, commit, reply, drain, clears: () => save.tourClears };
}

describe('a World Tour reopened while another tab has not heard of its own commit', () => {
  it('a visit that read the count after the commit adds nothing', async () => {
    const w = world();
    await w.win();
    await w.read();
    await w.commit();
    await w.visit();
    await w.drain();
    expect(w.clears()).toBe(1);
  });

  it('a refused retry that read the count before the commit does not add the win again', async () => {
    const w = world();
    await w.win(); // tab A
    await w.read();
    await w.visit(); // tab B reads the count before A's commit
    await w.read();
    await w.commit(); // A's, not heard of yet
    await w.commit(true); // B's is refused
    await w.reply(1); // B hears first
    await w.visit();
    await w.drain();
    expect(w.clears()).toBe(1);
  });

  it('a refused win stays owed when another win moved the count under the retry', async () => {
    const w = world();
    await w.win();
    await w.read();
    await w.commit(true);
    await w.reply();
    await w.visit(); // retries the refused win
    await w.read();
    await w.win(); // and another is won meanwhile
    await w.read();
    await w.commit(false, 1); // the new win's transaction
    await w.commit(true);
    await w.drain();
    await w.visit();
    await w.drain();
    expect(w.clears()).toBe(2);
  });

  it('a retry does not take back the mark of the write it overlapped', async () => {
    const w = world();
    await w.win(); // A
    await w.read();
    await w.win(); // C
    await w.read();
    await w.visit(); // B retries A's entry, still in flight
    await w.read();
    await w.commit(true); // A refused
    await w.commit(); // C saved
    await w.commit(true); // B refused
    await w.drain(); // A hears first and marks its win
    await w.visit();
    await w.drain();
    expect(w.clears()).toBe(2);
  });
});
