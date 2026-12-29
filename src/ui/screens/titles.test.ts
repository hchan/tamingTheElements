import { describe, expect, it } from 'vitest';
import { LADDER_START_RATING, advanceChapter } from '@core/index';
import { titleForChapter, titleForRating, titleForTourClears } from './titles';

describe('titleForTourClears', () => {
  it('has no title without clears', () => {
    expect([0, -1, NaN, Infinity].map(titleForTourClears)).toEqual([null, null, null, null]);
  });
  it('steps up at 1, 3 and 10 clears', () => {
    expect([1, 2, 3, 9, 10, 50].map(titleForTourClears)).toEqual([
      'Tour Finisher', 'Tour Finisher', 'Tour Veteran', 'Tour Veteran', 'Tour Legend', 'Tour Legend',
    ]);
  });
});

describe('titleForChapter', () => {
  it.each([0, -1, NaN, Infinity, -Infinity, 0.5])('returns null for %s', (c) => {
    expect(titleForChapter(c)).toBeNull();
  });

  it('maps each chapter to its title', () => {
    expect([1, 2, 3, 4, 5].map(titleForChapter)).toEqual([
      'Wanderer',
      'Spark Tamer',
      'Tide Caller',
      'Gale Rider',
      'Elemental Master',
    ]);
  });

  it('rounds fractional chapters down', () => {
    expect(titleForChapter(1.9)).toBe('Wanderer');
    expect(titleForChapter(2.5)).toBe('Spark Tamer');
    expect(titleForChapter(5.99)).toBe('Elemental Master');
  });

  // Finishing the story stops at chapter 5 (advanceChapter): a title above it could never be earned.
  it('caps at Elemental Master, the title of a finished story', () => {
    expect(titleForChapter(advanceChapter({ chapter: 4, garrison: [], completeTime: 1 }))).toBe('Elemental Master');
    expect(titleForChapter(6)).toBe('Elemental Master');
    expect(titleForChapter(99)).toBe('Elemental Master');
  });
});

describe('titleForRating', () => {
  it.each([NaN, Infinity, -Infinity, 0, 1400, 1499, 1500])('returns null for %s', (r) => {
    expect(titleForRating(r)).toBeNull();
  });

  it.each([
    [1501, 'Spark Tamer'],
    [1599, 'Spark Tamer'],
    [1600, 'Tide Caller'],
    [1699, 'Tide Caller'],
    [1700, 'Gale Rider'],
    [1799, 'Gale Rider'],
    [1800, 'Stone Warden'],
    [1899, 'Stone Warden'],
    [1900, 'Elemental Master'],
    [3000, 'Elemental Master'],
  ])('maps %s to %s', (r, t) => {
    expect(titleForRating(r)).toBe(t);
  });
});

describe('titleForRating at the ladder start', () => {
  it('has no title at the start rating and Spark Tamer just above', () => {
    expect(titleForRating(LADDER_START_RATING)).toBeNull();
    expect(titleForRating(LADDER_START_RATING + 1)).toBe('Spark Tamer');
  });
});
