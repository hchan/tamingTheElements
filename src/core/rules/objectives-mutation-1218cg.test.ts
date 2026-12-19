import { describe, expect, it } from 'vitest';
import { advanceChapter, objectivesMet, progress, type ObjectivesSave } from './objectives';

const save = (chapter: number, xps: number[], completeTime?: number | null): ObjectivesSave => ({
  chapter,
  garrison: xps.map((experience) => ({ experience })),
  ...(completeTime === undefined ? {} : { completeTime }),
});
const texts = (s: ObjectivesSave | null): string[] => progress(s).map((l) => l.text);

describe('objectivesMet mutation probes (1218cg)', () => {
  it('null save is never met', () => {
    expect(objectivesMet(null)).toBe(false);
  });
  it('chapter 1: first hero must be exactly level 5 (xp 5..7), only the first hero counts', () => {
    expect(objectivesMet(save(1, [4]))).toBe(false);
    expect(objectivesMet(save(1, [5]))).toBe(true);
    expect(objectivesMet(save(1, [7]))).toBe(true);
    expect(objectivesMet(save(1, [8]))).toBe(false);
    expect(objectivesMet(save(1, [1, 5]))).toBe(false);
    expect(objectivesMet(save(1, [5, 1]))).toBe(true);
    expect(objectivesMet(save(1, []))).toBe(false);
  });
  it('chapter 2: three heroes at exactly level 10 (xp 20..25)', () => {
    expect(objectivesMet(save(2, [20, 25, 22]))).toBe(true);
    expect(objectivesMet(save(2, [20, 25]))).toBe(false);
    expect(objectivesMet(save(2, [20, 25, 19]))).toBe(false);
    expect(objectivesMet(save(2, [20, 25, 26]))).toBe(false);
    expect(objectivesMet(save(2, [20, 25, 22, 1]))).toBe(true);
    expect(objectivesMet(save(2, [15, 15, 15]))).toBe(false);
  });
  it('chapter 3: three heroes at exactly level 15 (xp 50..59)', () => {
    expect(objectivesMet(save(3, [50, 59, 55]))).toBe(true);
    expect(objectivesMet(save(3, [50, 59]))).toBe(false);
    expect(objectivesMet(save(3, [50, 59, 49]))).toBe(false);
    expect(objectivesMet(save(3, [50, 59, 60]))).toBe(false);
    expect(objectivesMet(save(3, [20, 20, 20]))).toBe(false);
  });
  it('chapter 4 needs completeTime; null and undefined do not count, 0 does', () => {
    expect(objectivesMet(save(4, [1]))).toBe(false);
    expect(objectivesMet(save(4, [1], null))).toBe(false);
    expect(objectivesMet(save(4, [1], 0))).toBe(true);
    expect(objectivesMet(save(4, [1], 99))).toBe(true);
  });
  it('other chapters are never met', () => {
    expect(objectivesMet(save(0, [5]))).toBe(false);
    expect(objectivesMet(save(5, [50, 50, 50], 1))).toBe(false);
  });
});

describe('progress mutation probes (1218cg)', () => {
  it('null save, an empty chapter 1 garrison and unknown chapters have no lines', () => {
    expect(progress(null)).toEqual([]);
    expect(progress(save(1, []))).toEqual([]);
    expect(progress(save(9, [5]))).toEqual([]);
  });
  it('chapter 1 reports the first hero level and the levels remaining', () => {
    expect(texts(save(1, [1, 50]))).toEqual([
      'Current level of your elemental in your Garrison : 1',
      'You need to level this elemental 4 level(s) to meet the objectives of this chapter',
    ]);
    expect(texts(save(1, [8]))[1]).toBe(
      'You need to level this elemental -1 level(s) to meet the objectives of this chapter',
    );
  });
  it('chapter 2 shows garrison size and level 10 line with thresholds at 3', () => {
    expect(texts(save(2, [20]))).toEqual([
      'Garrison size: 1 - you need to capture 2 more characters',
      'Number of Level 10 Characters: 1 - you need to level 2 more characters to Level 10',
    ]);
    expect(texts(save(2, [20, 1]))[0]).toBe('Garrison size: 2 - you need to capture 1 more characters');
    expect(texts(save(2, [20, 21, 22]))).toEqual([
      'Garrison size: 3 - objective complete',
      'Number of Level 10 Characters: 3 - objective complete',
    ]);
    expect(texts(save(2, [20, 21, 1, 2]))).toEqual([
      'Garrison size: 4 - objective complete',
      'Number of Level 10 Characters: 2 - you need to level 1 more characters to Level 10',
    ]);
    expect(texts(save(2, []))[0]).toBe('Garrison size: 0 - you need to capture 3 more characters');
  });
  it('chapter 3 shows only the level 15 line', () => {
    expect(texts(save(3, [50, 51]))).toEqual([
      'Number of Level 15 Characters: 2 - you need to level 1 more characters to Level 15',
    ]);
    expect(texts(save(3, [50, 51, 52]))).toEqual(['Number of Level 15 Characters: 3 - objective complete']);
    expect(texts(save(3, [20]))).toEqual([
      'Number of Level 15 Characters: 0 - you need to level 3 more characters to Level 15',
    ]);
  });
  it('chapter 4 shows the menace line until complete', () => {
    expect(texts(save(4, [1]))).toEqual(['The dark menace still awaits you on the other side of the portal ...']);
    expect(texts(save(4, [1], null))).toHaveLength(1);
    expect(progress(save(4, [1], 0))).toEqual([]);
  });
});

describe('advanceChapter mutation probes (1218cg)', () => {
  it('adds one without a cap, and jumps to 5 once complete', () => {
    expect(advanceChapter(save(1, [1]))).toBe(2);
    expect(advanceChapter(save(4, [1]))).toBe(5);
    expect(advanceChapter(save(7, [1]))).toBe(8);
    expect(advanceChapter(save(2, [1], null))).toBe(3);
    expect(advanceChapter(save(2, [1], 0))).toBe(5);
    expect(advanceChapter(save(4, [1], 10))).toBe(5);
  });
});
