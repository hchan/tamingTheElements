import { describe, expect, it } from 'vitest';
import { LOSS_QUOTES, OPPONENT_QUOTES, WIN_QUOTES, lossQuote, quoteIndex, winQuote } from './win-quotes';

const fnv = (key: string, salt: number): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193);
  return Math.imul(h ^ salt, 0x01000193) >>> 0;
};

describe('win-quotes audit', () => {
  it('quoteIndex is FNV-1a with the salt folded in, modulo count', () => {
    for (const [k, s] of [['a', 0], ['a', 5], ['Fiara', 7], ['loss', 123]] as const) expect(quoteIndex(k, s, 1 << 30)).toBe(fnv(k, s) % (1 << 30));
    expect(quoteIndex('ab', 0, 1 << 30)).not.toBe(quoteIndex('ba', 0, 1 << 30));
  });

  it('winQuote picks the hero pool entry at quoteIndex(hero, salt, n)', () => {
    const pool = WIN_QUOTES['Fiara'] ?? [];
    expect(pool.length).toBeGreaterThan(1);
    for (const salt of [0, 1, 7, 99]) expect(winQuote('Fiara', salt)).toBe(pool[quoteIndex('Fiara', salt, pool.length)]);
    const rival = OPPONENT_QUOTES['Fiara>Curomo'] ?? [];
    expect(rival.length).toBeGreaterThan(1);
    for (const salt of [0, 1, 7, 99]) expect(winQuote('Fiara', salt, 'Curomo')).toBe(rival[quoteIndex('Fiara>Curomo', salt, rival.length)]);
  });

  it('lossQuote picks the loss pool entry at quoteIndex(loss, salt, n)', () => {
    expect(LOSS_QUOTES.length).toBeGreaterThan(1);
    for (const salt of [0, 3, 12]) expect(lossQuote(salt)).toBe(LOSS_QUOTES[quoteIndex('loss', salt, LOSS_QUOTES.length)]);
  });

  it('null or unknown hero falls back to the exact generic line; empty opponent is ignored', () => {
    const g = 'The elements are not kind. They are fair.';
    expect(winQuote(null, 4)).toBe(g);
    expect(winQuote('Nobody', 4, 'Fiara')).toBe(g);
    expect(winQuote('Fiara', 2, '')).toBe(winQuote('Fiara', 2));
  });
});
