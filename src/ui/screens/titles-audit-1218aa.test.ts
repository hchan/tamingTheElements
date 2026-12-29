import { describe, expect, it } from 'vitest';
import { nextRatingStep, titleForChapter, titleForRating, titleForTourClears } from './titles';

describe('titles audit 1218aa', () => {
  it('titleForChapter maps each chapter, floors, caps and rejects bad input', () => {
    expect(titleForChapter(0.5)).toBeNull();
    expect(titleForChapter(1)).toBe('Wanderer');
    expect(titleForChapter(1.9)).toBe('Wanderer');
    expect(titleForChapter(2)).toBe('Spark Tamer');
    expect(titleForChapter(3)).toBe('Tide Caller');
    expect(titleForChapter(4)).toBe('Gale Rider');
    expect(titleForChapter(5)).toBe('Elemental Master');
    expect(titleForChapter(6)).toBe('Elemental Master');
    expect(titleForChapter(99)).toBe('Elemental Master');
    expect(titleForChapter(Infinity)).toBeNull();
    expect(titleForChapter(NaN)).toBeNull();
  });

  it('titleForTourClears steps at 1, 3 and 10', () => {
    expect(titleForTourClears(0)).toBeNull();
    expect(titleForTourClears(1)).toBe('Tour Finisher');
    expect(titleForTourClears(2)).toBe('Tour Finisher');
    expect(titleForTourClears(3)).toBe('Tour Veteran');
    expect(titleForTourClears(9)).toBe('Tour Veteran');
    expect(titleForTourClears(10)).toBe('Tour Legend');
    expect(titleForTourClears(Infinity)).toBeNull();
  });

  it('titleForRating and nextRatingStep agree at every boundary', () => {
    expect(titleForRating(1500)).toBeNull();
    expect(titleForRating(1501)).toBe('Spark Tamer');
    expect(titleForRating(1599)).toBe('Spark Tamer');
    expect(titleForRating(1600)).toBe('Tide Caller');
    expect(titleForRating(1700)).toBe('Gale Rider');
    expect(titleForRating(1800)).toBe('Stone Warden');
    expect(titleForRating(1900)).toBe('Elemental Master');
    expect(titleForRating(NaN)).toBeNull();
    expect(nextRatingStep(1400)).toEqual({ at: 1501, title: 'Spark Tamer' });
    expect(nextRatingStep(1500)).toEqual({ at: 1501, title: 'Spark Tamer' });
    expect(nextRatingStep(1501)).toEqual({ at: 1600, title: 'Tide Caller' });
    expect(nextRatingStep(1899)).toEqual({ at: 1900, title: 'Elemental Master' });
    expect(nextRatingStep(1900)).toBeNull();
    expect(nextRatingStep(NaN)).toBeNull();
  });
});
