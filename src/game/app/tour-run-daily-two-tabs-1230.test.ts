/** Seeded interleavings of World Tour run and Daily Challenge writes by two tabs over one storage that fills and frees. */
import { describe, expect, it } from 'vitest';
import { beatsDaily, dailyBest, recordDailyResult, type DailyResult } from '../platform/daily-challenge-record';
import { ARCADE_RACES } from './arcade-pick';
import { startRun } from './tour-model';
import { TourSaveState } from './tour-save-note';
import { loadRun, type TourStorage } from './tour-store';

const random = (seed: number): (() => number) => {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 0x100000000;
};

/** One storage, a separate object per tab (each page holds its own refused writes). Full refuses a write that grows. */
function shared() {
  const map = new Map<string, string>();
  const box = { full: false };
  const tab = (): TourStorage => ({
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      if (box.full && v.length > (map.get(k)?.length ?? 0)) throw new Error('quota');
      map.set(k, v);
    },
    removeItem: (k) => void map.delete(k),
  });
  return { box, tab };
}

describe('two tabs writing the World Tour run and the Daily best', () => {
  it('the stored run never goes back, and no tab is offered an older run than the stored one', () => {
    const [a, b, c] = ARCADE_RACES;
    if (!a || !b || !c) throw new Error('need three arcade races');
    for (let seed = 1; seed <= 400; seed++) {
      const rnd = random(seed);
      const disk = shared();
      const tabs = [disk.tab(), disk.tab()].map((storage) => ({ storage, saves: new TourSaveState(storage) }));
      new TourSaveState(disk.tab()).save(startRun([a, b, c], seed));
      for (const t of tabs) t.saves.read();
      let stored = 0;
      for (let step = 0; step < 30; step++) {
        const t = tabs[rnd() < 0.5 ? 0 : 1] as (typeof tabs)[number];
        disk.box.full = rnd() < 0.4;
        const run = t.saves.stale() || rnd() < 0.2 ? t.saves.read() : loadRun(t.storage);
        if (run && run.stage < 8 && !t.saves.stale()) t.saves.save({ ...run, stage: run.stage + 1 });
        const now = loadRun(disk.tab())?.stage ?? -1;
        expect(now, `seed ${String(seed)} step ${String(step)}: stored`).toBeGreaterThanOrEqual(stored);
        stored = now;
        for (const each of tabs) expect(loadRun(each.storage)?.stage, `seed ${String(seed)} step ${String(step)}: seen`).toBeGreaterThanOrEqual(stored);
      }
    }
  });

  it('the Daily best is the best of the results the storage took, whichever tab wrote them', () => {
    const dates = ['2026-12-29', '2026-12-30'];
    for (let seed = 1; seed <= 400; seed++) {
      const rnd = random(seed);
      const disk = shared();
      const tabs = [disk.tab(), disk.tab()];
      const best = new Map<string, DailyResult>();
      for (let step = 0; step < 30; step++) {
        const tab = tabs[rnd() < 0.5 ? 0 : 1] as TourStorage;
        const date = dates[rnd() < 0.5 ? 0 : 1] as string;
        const result = { won: rnd() < 0.5, timeSec: Math.floor(rnd() * 200) };
        disk.box.full = rnd() < 0.3;
        recordDailyResult(date, result, tab);
        const prev = best.get(date);
        const kept = dailyBest(date, disk.tab());
        const took = kept?.won === result.won && kept.timeSec === result.timeSec;
        if ((!disk.box.full || took) && (!prev || beatsDaily(result, prev))) best.set(date, result);
        for (const d of dates) expect(dailyBest(d, disk.tab()), `seed ${String(seed)} step ${String(step)}: ${d}`).toEqual(best.get(d));
      }
    }
  });
});
