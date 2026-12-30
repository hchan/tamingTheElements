import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { describe, expect, it } from 'vitest';
import type { Rebase, Result, SaveStore, StorageAdapter } from '../platform/storage/save-store';
import { finishPendingTourClear, recordTourClear } from './tour-clears';

/** Seeded, so a failing case can be replayed. */
const random = (seed: number): (() => number) => {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 0x100000000;
};

/** Lets everything already released run as far as its next wait on the store. */
const settle = async (): Promise<void> => { for (let i = 0; i < 40; i++) await Promise.resolve(); };

/**
 * One save database and one localStorage behind two tabs. Nothing happens until the test releases it: a read, a write
 * transaction (taken in the order asked, as IndexedDB does) and the reply that reaches the tab afterwards.
 */
function world() {
  let save: SaveV2 = { ...newEmptyState(), createdTime: 100 };
  const map = new Map<string, string>();
  const reads: (() => void)[] = [];
  const writes: (() => void)[] = [];
  const replies: (() => void)[] = [];
  const full = { save: false, marks: false };
  const marks = (): StorageAdapter => ({
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      if (full.marks && v.length > (map.get(k)?.length ?? 0)) throw new Error('quota');
      map.set(k, v);
    },
    removeItem: (k) => void map.delete(k),
  });
  const store = {
    load: () => new Promise<Result<SaveV2>>((done) => { reads.push(() => { done({ ok: true, value: save }); }); }),
    save: (state: SaveV2, rebase?: Rebase) => new Promise<Result<SaveV2>>((done) => {
      writes.push(() => {
        const next = rebase ? rebase(save) : state;
        const refused = full.save;
        if (!refused) save = next;
        const reply: Result<SaveV2> = refused ? { ok: false, error: { kind: 'storage', message: 'full' } } : { ok: true, value: next };
        replies.push(() => { done(reply); });
      });
    }),
  } as unknown as SaveStore;
  const waiting = (): number => reads.length + writes.length + replies.length;
  /** Releases one waiting step of the kind `pick` lands on; writes go in the order they were asked. */
  const release = async (pick: () => number): Promise<void> => {
    const open = [reads, writes, replies].filter((q) => q.length > 0);
    const q = open[Math.floor(pick() * open.length)];
    if (!q) return;
    const [step] = q.splice(q === writes ? 0 : Math.floor(pick() * q.length), 1);
    step?.();
    await settle();
  };
  const drain = async (pick: () => number): Promise<void> => { while (waiting() > 0) await release(pick); };
  return { full, marks, store, release, drain, waiting, reads, writes, replies, clears: () => save.tourClears };
}

/** Both tabs win and reopen the World Tour in any order; then storage takes writes again and each tab visits once. */
async function run(seed: number, visits: boolean, fullMarks: boolean): Promise<{ wins: number; counted: number }> {
  const rnd = random(seed);
  const w = world();
  const tabs = [w.marks(), w.marks()];
  let wins = 0;
  for (let step = 0; step < 24; step++) {
    const tab = tabs[rnd() < 0.5 ? 0 : 1] as StorageAdapter;
    w.full.save = rnd() < 0.4;
    w.full.marks = fullMarks && rnd() < 0.3;
    const move = rnd();
    if (move < 0.2 && wins < 4) {
      wins++;
      void recordTourClear(w.store, tab);
      await settle();
    } else if (visits && move < 0.3 && w.waiting() === 0) {
      void finishPendingTourClear(w.store, tab);
      await settle();
    } else await w.release(rnd);
  }
  await w.drain(rnd);
  w.full.save = w.full.marks = false;
  for (const tab of tabs) {
    void finishPendingTourClear(w.store, tab);
    await settle();
    await w.drain(rnd);
  }
  return { wins, counted: w.clears() };
}

const first = (q: (() => void)[]): void => { q.shift()?.(); };

describe('World Tour wins from two tabs', () => {
  it('a win refused in one tab is still owed after the other tab saves its own', async () => {
    const w = world();
    const [a, b] = [w.marks(), w.marks()];
    void recordTourClear(w.store, a);
    void recordTourClear(w.store, b);
    await settle();
    first(w.reads);
    first(w.reads);
    await settle();
    first(w.writes); // A's transaction is taken
    w.full.save = true;
    first(w.writes); // B's is refused
    w.full.save = false;
    w.replies.reverse(); // and B hears first
    first(w.replies);
    await settle();
    first(w.replies);
    await settle();
    void finishPendingTourClear(w.store, a);
    await settle();
    await w.drain(() => 0);
    expect(w.clears()).toBe(2);
  });

  it('two refused wins stay two', async () => {
    const w = world();
    w.full.save = true;
    void recordTourClear(w.store, w.marks());
    void recordTourClear(w.store, w.marks());
    await settle();
    await w.drain(() => 0);
    w.full.save = false;
    void finishPendingTourClear(w.store, w.marks());
    await settle();
    await w.drain(() => 0);
    expect(w.clears()).toBe(2);
  });

  it('every win is counted once, however the writes and refusals interleave', async () => {
    const wrong: string[] = [];
    for (let seed = 1; seed <= 600; seed++) {
      for (const [visits, fullMarks] of [[false, false], [true, false], [false, true]] as const) {
        const { wins, counted } = await run(seed, visits, fullMarks);
        if (wins !== counted) wrong.push(`seed ${String(seed)} visits ${String(visits)} fullMarks ${String(fullMarks)}: ${String(counted)} of ${String(wins)}`);
      }
    }
    expect(wrong.slice(0, 8), `${String(wrong.length)} wrong`).toEqual([]);
  });
});
