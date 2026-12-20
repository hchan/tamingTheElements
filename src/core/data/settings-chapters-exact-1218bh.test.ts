import { describe, expect, it } from 'vitest';
import { DIFFICULTY, DISPLAY_SCALE, GARRISON_SORT_ORDER } from './settings';
import { CHAPTERS, GARRISON_MAX_SIZE, ARENA_WIDTH, ARENA_HEIGHT, CHARACTER_WIDTH } from './chapters';

describe('settings and chapters exact values (1218bh)', () => {
  it('difficulty presets are the five legacy values in order', () => {
    expect(Object.values(DIFFICULTY)).toEqual([0.25, 0.66, 0.85, 1.12, 1.5]);
    expect(Object.keys(DISPLAY_SCALE)).toEqual(['Smallest', 'Smaller', 'Medium', 'Large', 'Largest']);
    expect(Object.values(DISPLAY_SCALE)).toEqual([1, 1.1, 1.25, 1.4, 1.6]);
  });

  it('sort orders map three labels to 1, 2, 3', () => {
    expect(Object.values(GARRISON_SORT_ORDER)).toEqual([1, 2, 3]);
  });

  it('chapter XP caps and gain ranges are exact', () => {
    expect(CHAPTERS.map((c) => c.maxXp)).toEqual([5, 20, 50, 100, null]);
    expect(CHAPTERS.map((c) => c.xpGain)).toEqual([
      { min: 1, max: 1 },
      { min: 1, max: 2 },
      { min: 1, max: 3 },
      { min: 1, max: 4 },
      { min: 0, max: 0 },
    ]);
  });

  it('objectives per chapter and arena geometry are exact', () => {
    expect(CHAPTERS.map((c) => c.objectives.length)).toEqual([1, 2, 1, 1, 0]);
    expect(CHAPTERS[1]?.objectives).toEqual([
      { kind: 'garrisonSizeAtLeast', size: 3 },
      { kind: 'countAtLevel', level: 10, count: 3, exact: true },
    ]);
    expect([ARENA_WIDTH, ARENA_HEIGHT, CHARACTER_WIDTH, GARRISON_MAX_SIZE]).toEqual([1280, 720, 80, 10]);
  });
});
