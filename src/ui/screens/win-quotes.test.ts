import { describe, expect, it } from 'vitest';
import { QUOTE_LOCALES } from './win-quotes-locale';
import { LOSS_QUOTES, OPPONENT_QUOTES, WIN_QUOTES, lossQuote, quoteIndex, winQuote } from './win-quotes';

const HEROES = ['Curomo', 'Cyclonius', 'Echo', 'Fiara', 'Hyalia', 'Brazgor', 'Glimmaw', 'Durrok', 'Zephra', 'Ouroth', 'Abyssor', 'Vortigal', 'Umbrel', 'Ishimi', 'Kindrel', 'Lavax', 'Morblass', 'Nykra', 'Pax', 'Quarrak', 'Rokcore', 'Sindarosa', 'Treenoc', 'Wispera'];

describe('win quotes', () => {
  it('every hero in the text table has 2-3 short quotes', () => {
    for (const name of HEROES) {
      const q = WIN_QUOTES[name];
      expect(Array.isArray(q), name).toBe(true);
      expect(q?.length).toBeGreaterThanOrEqual(2);
      expect(q?.length).toBeLessThanOrEqual(3);
    }
  });
  it('quotes are short and never use banned player-facing words', () => {
    const all = [...Object.values(WIN_QUOTES).flat(), ...LOSS_QUOTES];
    for (const t of all) {
      expect(t.length).toBeLessThanOrEqual(60);
      expect(t).not.toMatch(/classic|arcade|ruleset|capture/i);
    }
  });
  it('is deterministic and in range', () => {
    expect(winQuote('Fiara', 7)).toBe(winQuote('Fiara', 7));
    expect(WIN_QUOTES['Fiara']).toContain(winQuote('Fiara', 7));
    expect(LOSS_QUOTES).toContain(lossQuote(3));
    for (let s = 0; s < 50; s++) expect(quoteIndex('x', s, 3)).toBeLessThan(3);
  });
  it('different salts reach every quote', () => {
    const seen = new Set<string>();
    for (let s = 0; s < 100; s++) seen.add(winQuote('Fiara', s));
    expect(seen.size).toBe(3);
  });
  it('unknown hero falls back to a generic line', () => {
    expect(winQuote(null, 0)).not.toBe('');
    expect(winQuote('Nobody', 1)).not.toBe('');
  });

  describe('opponent-keyed quotes', () => {
    const keys = Object.keys(OPPONENT_QUOTES);
    it('covers at least 6 distinct pairs with known heroes and short clean lines', () => {
      expect(keys.length).toBeGreaterThanOrEqual(6);
      for (const k of keys) {
        const [w, l] = k.split('>');
        expect(HEROES).toContain(w);
        expect(HEROES).toContain(l);
        for (const t of OPPONENT_QUOTES[k] ?? []) {
          expect(t.length).toBeLessThanOrEqual(60);
          expect(t).not.toMatch(/classic|arcade|ruleset|capture/i);
        }
      }
    });
    it('uses the rival pool deterministically when the pair is known', () => {
      for (const k of keys) {
        const [w, l] = k.split('>') as [string, string];
        for (let s = 0; s < 20; s++) {
          expect(OPPONENT_QUOTES[k]).toContain(winQuote(w, s, l));
          expect(winQuote(w, s, l)).toBe(winQuote(w, s, l));
        }
      }
    });
    it('falls back to the hero pool for unlisted or missing opponents', () => {
      for (let s = 0; s < 10; s++) {
        expect(winQuote('Fiara', s, 'Pax')).toBe(winQuote('Fiara', s));
        expect(winQuote('Fiara', s, null)).toBe(winQuote('Fiara', s));
        expect(WIN_QUOTES['Fiara']).toContain(winQuote('Fiara', s, 'Pax'));
      }
    });
  });

  describe('locale table', () => {
    it('falls back to English for unknown locales and missing ids', () => {
      expect(winQuote('Fiara', 7, null, 'xx')).toBe(winQuote('Fiara', 7));
      expect(lossQuote(3, 'xx')).toBe(lossQuote(3));
      QUOTE_LOCALES['zz'] = { 'loss.0': 'ZZ' };
      try {
        const seen = new Set<string>();
        for (let s = 0; s < 60; s++) seen.add(lossQuote(s, 'zz'));
        expect(seen.has('ZZ')).toBe(true);
        expect([...seen].filter((t) => t !== 'ZZ').length).toBeGreaterThan(0);
        expect([...seen].filter((t) => t !== 'ZZ').every((t) => LOSS_QUOTES.includes(t))).toBe(true);
      } finally {
        delete QUOTE_LOCALES['zz'];
      }
    });
    it('picks the same id in every locale (stable across languages)', () => {
      QUOTE_LOCALES['zz'] = { 'win.Fiara.0': 'A', 'win.Fiara.1': 'B', 'win.Fiara.2': 'C' };
      try {
        for (let s = 0; s < 20; s++) {
          const en = WIN_QUOTES['Fiara']?.indexOf(winQuote('Fiara', s)) ?? -1;
          expect(winQuote('Fiara', s, null, 'zz')).toBe(['A', 'B', 'C'][en]);
        }
      } finally {
        delete QUOTE_LOCALES['zz'];
      }
    });
  });
});
