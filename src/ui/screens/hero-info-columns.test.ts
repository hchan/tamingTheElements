import { afterEach, describe, expect, it, vi } from 'vitest';
import { PHONE_COLUMNS, HERO_COLUMNS, STYLE_WORDS, heroColumns } from './hero-info';

function fakeGrid(gridTemplateColumns: string): Element {
  vi.stubGlobal('getComputedStyle', () => ({ gridTemplateColumns }));
  return {} as Element;
}

afterEach(() => vi.unstubAllGlobals());

describe('heroColumns', () => {
  it('counts the resolved grid tracks', () => {
    expect(heroColumns(fakeGrid('100px 100px 100px 100px'), 3)).toBe(4);
  });

  it('tolerates extra whitespace between tracks', () => {
    expect(heroColumns(fakeGrid('  10px   20px  '), 9)).toBe(2);
  });

  it('uses the fallback when layout is unavailable (empty or none)', () => {
    expect(heroColumns(fakeGrid(''), 6)).toBe(6);
    expect(heroColumns(fakeGrid('none'), 5)).toBe(5);
    expect(heroColumns(fakeGrid('   '), 4)).toBe(4);
  });
});

describe('hero-info constants', () => {
  it('names both styles in words', () => {
    expect(STYLE_WORDS).toEqual({ melee: 'Melee', ranged: 'Ranged' });
  });

  it('keeps the phone and released-roster grids three wide', () => {
    expect(PHONE_COLUMNS).toBe(3);
    expect(HERO_COLUMNS).toBe(3);
  });
});
