import { describe, expect, it } from 'vitest';
import { LEGACY_CHARACTERS } from '../data/characters';
import { newEmptyState } from '../save/v2';
import { addEveryRace, advanceChapterCheat, fullGarrison, levelHero, xpForLevel } from './save-edits';

const ids = (): { next: () => string } => {
  let n = 0;
  return { next: () => `id-${String(n++)}` };
};
const hero = (id: string, characterName: string, experience: number) => ({ id, experience, characterName });

describe('save-edits audit', () => {
  it('xpForLevel hits every band edge and clamps junk input', () => {
    const got = [-3, 0, 4, 4.9, 5, 9, 10, 14, 15, 16].map(xpForLevel);
    expect(got).toEqual([0, 0, 4, 4, 5, 17, 20, 44, 50, 60]);
  });

  it('levelHero edits only the indexed hero, by or to, with a floor of level 1', () => {
    const save = { ...newEmptyState(), garrison: [hero('a', 'Pax', 5), hero('b', 'Pax', 5)] };
    expect(levelHero(save, 1, { by: 5 }).garrison.map((g) => g.experience)).toEqual([5, 20]);
    expect(levelHero(save, 0, { to: 10 }).garrison.map((g) => g.experience)).toEqual([20, 5]);
    expect(levelHero(save, 0, { by: -9 }).garrison[0]?.experience).toBe(1);
    expect(levelHero(save, 2, { to: 3 })).toBe(save);
    expect(levelHero(save, -1, { to: 3 })).toBe(save);
    expect(save.garrison[0]?.experience).toBe(5);
  });

  it('advanceChapterCheat steps by one, starts at 1 and caps at 5', () => {
    const at = (chapter: number): number => advanceChapterCheat({ ...newEmptyState(), chapter }).chapter;
    expect([0, 1, 2, 4, 5, 6].map(at)).toEqual([1, 2, 3, 5, 5, 5]);
  });

  it('addEveryRace and fullGarrison add the right counts, levels and stamps', () => {
    const save = { ...newEmptyState(), chapter: 3, garrison: [hero('a', 'Custom', 7)] };
    const added = addEveryRace(save, 11, ids());
    const playable = LEGACY_CHARACTERS.length - 1;
    expect(added.garrison).toHaveLength(1 + playable);
    expect(added.chapter).toBe(3);
    expect(added.garrison.map((g) => g.characterName)).not.toContain('Eternal Void');
    expect(fullGarrison(save, 1, ids()).garrison.every((g) => g.characterName === 'Custom' || g.experience === 50)).toBe(true);
    expect(added.garrison[1]).toMatchObject({ id: 'id-0', experience: 1, createdTime: 11, lastModifiedTime: 11 });
    const full = fullGarrison({ ...save, chapter: 0, garrison: [hero('a', 'Pax', 1)] }, 12, ids(), 10);
    expect(full.garrison).toHaveLength(LEGACY_CHARACTERS.length);
    expect(full.garrison.every((g) => g.experience === 20)).toBe(true);
    expect(full.garrison[0]).toMatchObject({ id: 'a', lastModifiedTime: 12 });
    expect(full.chapter).toBe(1);
  });
});
