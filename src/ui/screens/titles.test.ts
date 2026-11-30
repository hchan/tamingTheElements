import { describe, expect, it } from 'vitest';
import { titleForChapter } from './titles';

describe('titleForChapter', () => {
  it.each([0, -1, NaN, Infinity, -Infinity, 0.5])('returns null for %s', (c) => {
    expect(titleForChapter(c)).toBeNull();
  });

  it('maps each chapter to its title', () => {
    expect([1, 2, 3, 4, 5, 6].map(titleForChapter)).toEqual([
      'Wanderer',
      'Spark Tamer',
      'Tide Caller',
      'Gale Rider',
      'Stone Warden',
      'Elemental Master',
    ]);
  });

  it('rounds fractional chapters down', () => {
    expect(titleForChapter(1.9)).toBe('Wanderer');
    expect(titleForChapter(2.5)).toBe('Spark Tamer');
    expect(titleForChapter(5.99)).toBe('Stone Warden');
  });

  it('caps at Elemental Master', () => {
    expect(titleForChapter(6)).toBe('Elemental Master');
    expect(titleForChapter(99)).toBe('Elemental Master');
  });
});
