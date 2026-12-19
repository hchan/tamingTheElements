/**
 * Mutation audit 1218cc for objectives.ts. Tests only.
 * Equivalent mutants (no test can kill them): see the report comment at the end of this file.
 */
import { describe, expect, it } from 'vitest';
import { advanceChapter, objectivesMet, progress } from './objectives';
import type { ObjectivesSave } from './objectives';

// levelFromXp: 0..4 -> xp, 5..19 -> 5 + floor((xp-5)/3), 20..49 -> 10 + floor((xp-20)/6), 50+ -> 15 + floor((xp-50)/10)
const L5 = 5;
const L10 = 20;
const L15 = 50;
const g = (...xps: number[]) => xps.map((experience) => ({ experience }));
const sv = (chapter: number, garrison: { experience: number }[], completeTime?: number | null): ObjectivesSave => ({
  chapter,
  garrison,
  ...(completeTime === undefined ? {} : { completeTime }),
});

describe('objectivesMet', () => {
  it('null save is not met', () => {
    expect(objectivesMet(null)).toBe(false);
  });
  it('chapter 1 needs the first hero at exactly level 5', () => {
    expect(objectivesMet(sv(1, g(4)))).toBe(false);
    expect(objectivesMet(sv(1, g(L5)))).toBe(true);
    expect(objectivesMet(sv(1, g(7)))).toBe(true);
    expect(objectivesMet(sv(1, g(8)))).toBe(false); // level 6 (legacy oddity)
    expect(objectivesMet(sv(1, g(L10 - 1, L5)))).toBe(false); // only index 0 matters
    expect(objectivesMet(sv(1, g(L5, 0)))).toBe(true);
    expect(objectivesMet(sv(1, []))).toBe(false);
  });
  it('chapter 2 counts exactly level 10 heroes, at least 3', () => {
    expect(objectivesMet(sv(2, g(L10, L10)))).toBe(false);
    expect(objectivesMet(sv(2, g(L10, L10, L10)))).toBe(true);
    expect(objectivesMet(sv(2, g(L10, L10, L10, L10)))).toBe(true);
    expect(objectivesMet(sv(2, g(L10, L10, 26)))).toBe(false); // 26 is level 11
    expect(objectivesMet(sv(2, g(L10, L10, 19)))).toBe(false); // 19 is level 9
    expect(objectivesMet(sv(2, g(L15, L15, L15)))).toBe(false);
  });
  it('chapter 3 counts exactly level 15 heroes, at least 3', () => {
    expect(objectivesMet(sv(3, g(L15, L15)))).toBe(false);
    expect(objectivesMet(sv(3, g(L15, L15, L15)))).toBe(true);
    expect(objectivesMet(sv(3, g(L15, L15, 60)))).toBe(false); // 60 is level 16
    expect(objectivesMet(sv(3, g(L15, L15, 49)))).toBe(false); // 49 is level 14
    expect(objectivesMet(sv(3, g(L10, L10, L10)))).toBe(false);
  });
  it('chapter 4 needs completeTime non-null; others never', () => {
    expect(objectivesMet(sv(4, g(0)))).toBe(false);
    expect(objectivesMet(sv(4, g(0), null))).toBe(false);
    expect(objectivesMet(sv(4, g(0), 0))).toBe(true);
    expect(objectivesMet(sv(4, g(0), 9))).toBe(true);
    expect(objectivesMet(sv(5, g(L5, L5, L5), 9))).toBe(false);
    expect(objectivesMet(sv(0, g(L5), 9))).toBe(false);
  });
});

describe('progress', () => {
  it('null and unknown chapters are empty', () => {
    expect(progress(null)).toEqual([]);
    expect(progress(sv(5, g(1)))).toEqual([]);
    expect(progress(sv(1, []))).toEqual([]);
  });
  it('chapter 1 shows level and levels still needed', () => {
    expect(progress(sv(1, g(2)))).toEqual([
      { text: 'Current level of your elemental in your Garrison : 2' },
      { text: 'You need to level this elemental 3 level(s) to meet the objectives of this chapter' },
    ]);
    expect(progress(sv(1, g(11)))[0]?.text).toBe('Current level of your elemental in your Garrison : 7');
    expect(progress(sv(1, g(11)))[1]?.text).toContain('-2 level(s)');
  });
  it('chapter 2 shows garrison size then level-10 count', () => {
    expect(progress(sv(2, g(L10)))).toEqual([
      { text: 'Garrison size: 1 - you need to capture 2 more characters' },
      { text: 'Number of Level 10 Characters: 1 - you need to level 2 more characters to Level 10' },
    ]);
    expect(progress(sv(2, g(L10, L10)))[0]?.text).toBe('Garrison size: 2 - you need to capture 1 more characters');
    expect(progress(sv(2, g(L10, L10, L10)))).toEqual([
      { text: 'Garrison size: 3 - objective complete' },
      { text: 'Number of Level 10 Characters: 3 - objective complete' },
    ]);
    expect(progress(sv(2, g(0, 0, 0, 0)))[0]?.text).toBe('Garrison size: 4 - objective complete');
    expect(progress(sv(2, g(0, 0, 0)))[1]?.text).toBe(
      'Number of Level 10 Characters: 0 - you need to level 3 more characters to Level 10',
    );
  });
  it('chapter 3 shows one level-15 line', () => {
    expect(progress(sv(3, g(L15, L15)))).toEqual([
      { text: 'Number of Level 15 Characters: 2 - you need to level 1 more characters to Level 15' },
    ]);
    expect(progress(sv(3, g(L15, L15, L15, L15)))).toEqual([
      { text: 'Number of Level 15 Characters: 4 - objective complete' },
    ]);
  });
  it('chapter 4 shows the menace line until completed', () => {
    expect(progress(sv(4, g(1)))).toEqual([{ text: 'The dark menace still awaits you on the other side of the portal ...' }]);
    expect(progress(sv(4, g(1), null))).toHaveLength(1);
    expect(progress(sv(4, g(1), 0))).toEqual([]);
  });
});

describe('advanceChapter', () => {
  it('adds one, or jumps to 5 once complete', () => {
    expect(advanceChapter(sv(1, []))).toBe(2);
    expect(advanceChapter(sv(3, []))).toBe(4);
    expect(advanceChapter(sv(4, [], null))).toBe(5);
    expect(advanceChapter(sv(4, [], 0))).toBe(5);
    expect(advanceChapter(sv(2, [], 0))).toBe(5);
    expect(advanceChapter(sv(7, []))).toBe(8);
  });
});

// Equivalent mutants recorded (none found killable-or-not beyond the below):
// - `count < 3` -> `count <= 2` in levelLine and `size < 3` -> `size <= 2` in progress case 2 (identical for integers).
