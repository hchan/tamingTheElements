import { describe, expect, it } from 'vitest';
import { DIFFICULTY, DISPLAY_SCALE, GARRISON_SORT_ORDER, DEFAULT_DIFFICULTY, DEFAULT_DISPLAY_SCALE, DEFAULT_GARRISON_SORT_ORDER } from './settings';
import { CHAPTERS, GARRISON_MAX_SIZE, ARENA_WIDTH, ARENA_HEIGHT, CHARACTER_WIDTH } from './chapters';

describe('settings tables', () => {
  it('difficulty presets are strictly increasing and the default is one of them', () => {
    const v = Object.values(DIFFICULTY);
    for (let i = 1; i < v.length; i++) expect(v[i] as number).toBeGreaterThan(v[i - 1] as number);
    expect(v).toContain(DEFAULT_DIFFICULTY);
  });

  it('display scales are strictly increasing, start at 1, and include the default', () => {
    const v = Object.values(DISPLAY_SCALE);
    expect(v[0]).toBe(1);
    for (let i = 1; i < v.length; i++) expect(v[i] as number).toBeGreaterThan(v[i - 1] as number);
    expect(v).toContain(DEFAULT_DISPLAY_SCALE);
  });

  it('sort orders are 1..3 with no duplicates and include the default', () => {
    const v = Object.values(GARRISON_SORT_ORDER);
    expect([...v].sort((a, b) => a - b)).toEqual([1, 2, 3]);
    expect(v).toContain(DEFAULT_GARRISON_SORT_ORDER);
  });
});

describe('chapter table invariants', () => {
  it('chapters are numbered 1..5 in order', () => {
    expect(CHAPTERS.map((c) => c.chapter)).toEqual([1, 2, 3, 4, 5]);
  });

  it('XP caps grow with chapter, only the last is uncapped', () => {
    const caps = CHAPTERS.slice(0, -1).map((c) => c.maxXp as number);
    for (let i = 1; i < caps.length; i++) expect(caps[i] as number).toBeGreaterThan(caps[i - 1] as number);
    expect(CHAPTERS.slice(0, -1).every((c) => c.maxXp !== null)).toBe(true);
    expect(CHAPTERS.at(-1)?.maxXp).toBeNull();
  });

  it('xpGain ranges are well-formed (min <= max) and a win never exceeds the cap', () => {
    for (const c of CHAPTERS) {
      expect(c.xpGain.min, String(c.chapter)).toBeLessThanOrEqual(c.xpGain.max);
      if (c.maxXp !== null) expect(c.xpGain.max).toBeLessThanOrEqual(c.maxXp);
    }
  });

  it('garrison objectives fit inside the garrison and the final chapter has none', () => {
    for (const c of CHAPTERS) for (const o of c.objectives) {
      if (o.kind === 'countAtLevel') expect(o.count).toBeLessThanOrEqual(GARRISON_MAX_SIZE);
      if (o.kind === 'garrisonSizeAtLeast') expect(o.size).toBeLessThanOrEqual(GARRISON_MAX_SIZE);
    }
    expect(CHAPTERS.at(-1)?.objectives).toEqual([]);
  });

  it('arena is wider than tall and two characters fit across it', () => {
    expect(ARENA_WIDTH).toBeGreaterThan(ARENA_HEIGHT);
    expect(CHARACTER_WIDTH * 2).toBeLessThan(ARENA_WIDTH);
  });
});
