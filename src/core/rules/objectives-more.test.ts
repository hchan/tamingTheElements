import { describe, expect, it } from 'vitest';
import { advanceChapter, objectivesMet, progress } from './objectives';

describe('objectives edge cases (mutation survivors)', () => {
  it('chapter 1 needs exactly level 5: level 6 (xp 8) is not met', () => {
    // levelFromXp(8) = 5 + floor(3/3) = 6
    expect(objectivesMet({ chapter: 1, garrison: [{ experience: 8 }] })).toBe(false);
    expect(objectivesMet({ chapter: 1, garrison: [{ experience: 5 }] })).toBe(true);
    expect(objectivesMet({ chapter: 1, garrison: [{ experience: 4 }] })).toBe(false);
  });
  it('a null completeTime counts as not complete (legacy != null)', () => {
    const save = { chapter: 4, garrison: [], completeTime: null };
    expect(objectivesMet(save)).toBe(false);
    expect(progress(save)).toHaveLength(1);
  });
  it('null completeTime advances by one chapter, completed jumps to 5', () => {
    expect(advanceChapter({ chapter: 2, garrison: [], completeTime: null })).toBe(3);
    expect(advanceChapter({ chapter: 2, garrison: [], completeTime: 0 })).toBe(5);
  });
});
