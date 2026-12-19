import { describe, expect, it } from 'vitest';
import { LOSS_QUOTES, WIN_QUOTES, lossQuote, quoteIndex, winQuote } from './win-quotes';

describe('win quotes exact values (audit 1218x)', () => {
  it('quoteIndex pins the FNV-1a fold, salt and modulus', () => {
    expect(quoteIndex('Fiara', 0, 3)).toBe(0);
    expect(quoteIndex('Fiara', 1, 3)).toBe(2);
    expect(quoteIndex('loss', 5, 3)).toBe(2);
    expect(quoteIndex('x', -1, 7)).toBe(5);
    expect(quoteIndex('', 0, 5)).toBe(1);
  });
  it('winQuote and lossQuote pick the pinned lines', () => {
    expect([0, 1, 2, 3].map((s) => winQuote('Fiara', s))).toEqual(['Ash is honest. So am I.', 'Truth leaves a scorch mark.', 'Truth leaves a scorch mark.', 'Burn clean, or not at all.']);
    expect([0, 1, 2].map((s) => lossQuote(s))).toEqual(['Not enough. Not yet.', 'The ground is cold. Rise, or stay.', 'The ground is cold. Rise, or stay.']);
  });
  it('generic fallback text and table sizes are exact', () => {
    expect(winQuote(null, 0)).toBe('The elements are not kind. They are fair.');
    expect(winQuote('Nobody', 3)).toBe('The elements are not kind. They are fair.');
    expect(LOSS_QUOTES.length).toBe(3);
    expect(Object.keys(WIN_QUOTES).length).toBe(24);
  });
});
