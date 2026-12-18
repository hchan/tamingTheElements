import { describe, expect, it } from 'vitest';
import { levelFromXp } from '../rules/progression';
import { newEmptyState, type SaveV2 } from '../save/v2';
import { LAST_CHAPTER, addEveryRace, advanceChapterCheat, fullGarrison, levelHero, xpForLevel } from './save-edits';

const counter = () => {
  let n = 0;
  return { next: () => `id-${String(n++)}` };
};
const hero = (characterName: string, experience: number, id = 'h') => ({ id, characterName, experience, createdTime: 1, lastModifiedTime: 2 });
const base = (over: Partial<SaveV2> = {}): SaveV2 => ({ ...newEmptyState(), ...over });

describe('xpForLevel exact values', () => {
  it('matches the band starts and steps', () => {
    const table: Array<[number, number]> = [
      [0, 0], [1, 1], [4, 4], [5, 5], [6, 8], [9, 17], [10, 20], [11, 26], [14, 44], [15, 50], [16, 60], [20, 100],
    ];
    for (const [l, xp] of table) expect(xpForLevel(l)).toBe(xp);
  });
  it('clamps negatives to 0 and truncates fractions', () => {
    expect(xpForLevel(-3)).toBe(0);
    expect(xpForLevel(4.9)).toBe(4);
    expect(xpForLevel(5.9)).toBe(5);
  });
});

describe('levelHero', () => {
  const save = base({ garrison: [hero('A', 10, 'a'), hero('B', 20, 'b'), hero('C', 7, 'c')] });
  it('edits only the indexed hero and keeps other fields', () => {
    const r = levelHero(save, 1, { to: 10 });
    expect(r.garrison[0]).toBe(save.garrison[0]);
    expect(r.garrison[2]).toBe(save.garrison[2]);
    expect(r.garrison[1]).toEqual({ ...hero('B', 20, 'b'), experience: 20 });
    expect(levelHero(save, 0, { to: 10 }).garrison[0]?.experience).toBe(20);
  });
  it('index 0 and the last index are valid, length is not', () => {
    expect(levelHero(save, 0, { to: 1 }).garrison[0]?.experience).toBe(1);
    expect(levelHero(save, 2, { to: 1 }).garrison[2]?.experience).toBe(1);
    expect(levelHero(save, 3, { to: 1 })).toBe(save);
    expect(levelHero(save, -1, { to: 1 })).toBe(save);
  });
  it('by is relative to the current level and can go down', () => {
    // xp 10 is level 6
    expect(levelFromXp(10)).toBe(6);
    expect(levelHero(save, 0, { by: 2 }).garrison[0]?.experience).toBe(xpForLevel(8));
    expect(levelHero(save, 0, { by: -2 }).garrison[0]?.experience).toBe(xpForLevel(4));
  });
  it('never goes below level 1', () => {
    expect(levelHero(save, 0, { by: -50 }).garrison[0]?.experience).toBe(1);
    expect(levelHero(save, 0, { to: 0 }).garrison[0]?.experience).toBe(1);
    expect(levelHero(save, 0, { to: -9 }).garrison[0]?.experience).toBe(1);
  });
  it('keeps other save fields', () => {
    expect(levelHero({ ...save, chapter: 3 }, 0, { to: 5 }).chapter).toBe(3);
  });
});

describe('advanceChapterCheat', () => {
  it('steps by one from every chapter and caps at LAST_CHAPTER', () => {
    expect(LAST_CHAPTER).toBe(5);
    const got = [0, 1, 2, 3, 4, 5, 6].map((c) => advanceChapterCheat(base({ chapter: c })).chapter);
    expect(got).toEqual([1, 2, 3, 4, 5, 5, 5]);
  });
  it('treats a negative chapter as the start', () => {
    expect(advanceChapterCheat(base({ chapter: -4 })).chapter).toBe(1);
  });
});

describe('addEveryRace', () => {
  it('adds level-1 heroes with fresh ids and the given time, keeping existing members first', () => {
    const existing = hero('Fiara', 33, 'keep');
    const r = addEveryRace(base({ chapter: 0, garrison: [existing] }), 77, counter());
    expect(r.garrison[0]).toBe(existing);
    expect(r.chapter).toBe(1);
    const added = r.garrison.slice(1);
    expect(added.length).toBeGreaterThan(5);
    added.forEach((g, i) => {
      expect(g.id).toBe(`id-${String(i)}`);
      expect(g.experience).toBe(1);
      expect(g.createdTime).toBe(77);
      expect(g.lastModifiedTime).toBe(77);
      expect(g.characterName).not.toBe('Fiara');
      expect(g.characterName).not.toBe('Eternal Void');
    });
  });
  it('keeps a higher chapter and does not consume ids when nothing is missing', () => {
    const ids = counter();
    const all = addEveryRace(base({ chapter: 4 }), 1, ids);
    expect(all.chapter).toBe(4);
    const again = addEveryRace(all, 2, ids);
    expect(again.garrison).toEqual(all.garrison);
    expect(ids.next()).toBe(`id-${String(all.garrison.length)}`);
  });
});

describe('fullGarrison', () => {
  it('uses the given level and default 15, stamps lastModified on raised heroes only', () => {
    const save = base({ garrison: [hero('Fiara', 1, 'f'), hero('Custom', 3, 'c')] });
    const r = fullGarrison(save, 50, counter(), 5);
    const fiara = r.garrison.find((g) => g.characterName === 'Fiara');
    expect(fiara).toEqual({ id: 'f', characterName: 'Fiara', experience: 5, createdTime: 1, lastModifiedTime: 50 });
    expect(r.garrison.find((g) => g.characterName === 'Custom')).toEqual(hero('Custom', 3, 'c'));
    expect(fullGarrison(save, 50, counter()).garrison.find((g) => g.characterName === 'Fiara')?.experience).toBe(50);
  });
  it('adds missing heroes with ids and both times, and raises only the first duplicate', () => {
    const save = base({ chapter: 3, garrison: [hero('Fiara', 1, 'f1'), hero('Fiara', 2, 'f2')] });
    const r = fullGarrison(save, 9, counter(), 10);
    expect(r.chapter).toBe(3);
    const fiaras = r.garrison.filter((g) => g.characterName === 'Fiara');
    expect(fiaras.map((g) => g.experience)).toEqual([20, 2]);
    expect(fiaras[1]).toBe(save.garrison[1]);
    const added = r.garrison.slice(2);
    added.forEach((g, i) => {
      expect(g.id).toBe(`id-${String(i)}`);
      expect(g.experience).toBe(20);
      expect(g.createdTime).toBe(9);
      expect(g.lastModifiedTime).toBe(9);
    });
    expect(added.some((g) => g.characterName === 'Eternal Void')).toBe(true);
    expect(added.some((g) => g.characterName === 'Fiara')).toBe(false);
  });
});
