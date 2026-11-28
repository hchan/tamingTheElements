import { describe, expect, it } from 'vitest';
import { CHARACTERS } from './characters';
import { CHARACTER_HEIGHT, CHARACTER_WIDTH } from './chapters';
import { boxOfDef, boxOfSlug, sizeHeightPx } from './size';

describe('sizeHeightPx', () => {
  it('is the base height at 100% and scales linearly', () => {
    expect(sizeHeightPx(100)).toBe(CHARACTER_HEIGHT);
    expect(sizeHeightPx(200)).toBe(CHARACTER_HEIGHT * 2);
  });

  it('floors fractional results', () => {
    expect(sizeHeightPx(101)).toBe(Math.floor((CHARACTER_HEIGHT * 101) / 100));
    expect(sizeHeightPx(1)).toBe(0);
  });
});

describe('boxOfDef', () => {
  it('falls back to the square box for an unknown def index', () => {
    expect(boxOfDef(-1)).toEqual([CHARACTER_WIDTH, CHARACTER_HEIGHT]);
    expect(boxOfDef(CHARACTERS.length)).toEqual([CHARACTER_WIDTH, CHARACTER_HEIGHT]);
  });

  it('matches boxOfSlug for every registered character', () => {
    CHARACTERS.forEach((c, i) => {
      expect(boxOfDef(i)).toEqual(boxOfSlug(c.id));
    });
  });

  it('gives the non-square box of a listed character', () => {
    const i = CHARACTERS.findIndex((c) => c.id === 'ouroth');
    if (i >= 0) expect(boxOfDef(i)).toEqual(boxOfSlug('ouroth'));
    expect(boxOfSlug('ouroth')[0]).toBeGreaterThan(boxOfSlug('ouroth')[1]);
  });
});
