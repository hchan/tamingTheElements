import { describe, expect, it } from 'vitest';
import { grantReward, savedRewards } from './bonus-stage-store';
import { isHeroLessonDone, markHeroLessonDone } from '../platform/hero-lesson-done';

/** Browser storage shared by two tabs that refuses a write which would not fit: a shorter rewrite still goes in. */
function quotaStorage() {
  const map = new Map<string, string>();
  const size = (): number => [...map].reduce((n, [k, v]) => n + k.length + v.length, 0);
  const box = { limit: 1_000_000 };
  const tab = () => ({
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      const before = map.has(k) ? k.length + (map.get(k) as string).length : 0;
      const after = k.length + v.length;
      if (after > before && size() - before + after > box.limit) throw new Error('quota');
      map.set(k, v);
    },
  });
  return { box, size, tab };
}

/** Seeded, so a failing case can be replayed. */
const random = (seed: number): (() => number) => {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 0x100000000;
};

describe('two tabs and a storage that fills and frees', () => {
  it('a hero lesson one tab stored is never hidden from, or written over by, a tab whose own write was refused', () => {
    const heroes = ['a', 'b', 'c', 'd', 'e', 'f'];
    for (let seed = 1; seed <= 200; seed++) {
      const rnd = random(seed);
      const disk = quotaStorage();
      const tabs = [disk.tab(), disk.tab()];
      const stored = new Set<string>();
      for (let step = 0; step < 12; step++) {
        const tab = tabs[rnd() < 0.5 ? 0 : 1] as (typeof tabs)[number];
        const hero = heroes[Math.floor(rnd() * heroes.length)] as string;
        disk.box.limit = rnd() < 0.4 ? disk.size() : 1_000_000;
        markHeroLessonDone(hero, tab);
        const onDisk = disk.tab();
        for (const h of heroes) if (isHeroLessonDone(h, onDisk)) stored.add(h);
        for (const h of stored) {
          expect(isHeroLessonDone(h, onDisk), `seed ${String(seed)} step ${String(step)}: ${h} stored`).toBe(true);
          for (const t of tabs) expect(isHeroLessonDone(h, t), `seed ${String(seed)} step ${String(step)}: ${h} seen`).toBe(true);
        }
      }
    }
  });

  it('a Bonus Stage open in two tabs pays one medal when storage is full as the first tab finishes it', () => {
    const disk = quotaStorage();
    const [first, second] = [disk.tab(), disk.tab()];
    grantReward(first, 'gold', '7:3');
    disk.box.limit = disk.size(); // full: the totals can be rewritten, the list of finished stages cannot grow
    expect(grantReward(first, 'gold', '7:6').saved).toBe(true);
    expect(grantReward(second, 'gold', '7:6').already).toBe(true);
    expect(savedRewards(second).gold).toBe(2);
  });
});
