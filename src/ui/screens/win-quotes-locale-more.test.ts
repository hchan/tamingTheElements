import { afterEach, describe, expect, it } from 'vitest';
import { ENGLISH_QUOTES, QUOTE_LOCALES, quoteText } from './win-quotes-locale';

const ids = Object.keys(ENGLISH_QUOTES);

describe('win-quotes-locale (more)', () => {
  afterEach(() => {
    delete QUOTE_LOCALES['xx'];
  });

  it('pins the table size and per-kind counts', () => {
    expect(ids.length).toBe(99);
    expect(ids.filter((k) => k.startsWith('win.')).length).toBe(72);
    expect(ids.filter((k) => k.startsWith('rival.')).length).toBe(24);
    expect(ids.filter((k) => k.startsWith('loss.')).length).toBe(3);
  });

  it('gives each rival pair exactly two quotes (.0 and .1)', () => {
    const pairs = new Set(ids.filter((k) => k.startsWith('rival.')).map((k) => k.slice(0, -2)));
    expect(pairs.size).toBe(12);
    for (const p of pairs) {
      expect(ENGLISH_QUOTES[p + '.0'], p).toMatch(/\S/);
      expect(ENGLISH_QUOTES[p + '.1'], p).toMatch(/\S/);
      expect(ENGLISH_QUOTES[p + '.2'], p).toBeUndefined();
    }
  });

  it('pins sample exact texts', () => {
    expect(quoteText('win.Curomo.0')).toBe('The tide takes what it is owed.');
    expect(quoteText('win.Wispera.2')).toBe('The air is quiet again.');
    expect(quoteText('rival.Fiara>Curomo.0')).toBe('Steam is just water giving up.');
    expect(quoteText('rival.Wispera>Quarrak.1')).toBe('The wind wore you down.');
    expect(quoteText('loss.0')).toBe('The ground is cold. Rise, or stay.');
    expect(quoteText('loss.2')).toBe('The elements are patient. Be patient too.');
  });

  it('keeps the rival direction (winner>loser) distinct', () => {
    expect(quoteText('rival.Curomo>Fiara.0')).not.toBe(quoteText('rival.Fiara>Curomo.0'));
  });

  it('prefers a registered locale and passes an explicit en through', () => {
    QUOTE_LOCALES['xx'] = { 'rival.Fiara>Curomo.1': 'R', 'loss.2': '' };
    expect(quoteText('rival.Fiara>Curomo.1', 'xx')).toBe('R');
    expect(quoteText('rival.Fiara>Curomo.0', 'xx')).toBe('Steam is just water giving up.');
    expect(quoteText('loss.2', 'xx')).toBe('');
    expect(quoteText('loss.2', 'en')).toBe('The elements are patient. Be patient too.');
    expect(quoteText('nope', 'xx')).toBe('');
  });

  it('does not resolve ids through an inherited locale entry', () => {
    expect(quoteText('hasOwnProperty', '__proto__')).toBe('');
    expect(quoteText('constructor', '__proto__')).toBe('');
    expect(quoteText('toString', 'constructor')).toBe('');
  });

  it('pins every remaining rival quote text', () => {
    expect(quoteText('rival.Kindrel>Hyalia.1')).toBe('Your air only fed the spark.');
    expect(quoteText('rival.Kindrel>Hyalia.0')).toBe('Glass cracks in the heat.');
    expect(quoteText('rival.Hyalia>Kindrel.1')).toBe('Sparks need air. I took it.');
    expect(quoteText('rival.Lavax>Nykra.1')).toBe('Steam rises. You do not.');
    expect(quoteText('rival.Nykra>Lavax.1')).toBe('Water finds every crack in you.');
    expect(quoteText('rival.Zephra>Durrok.1')).toBe('Too slow, digger.');
    expect(quoteText('rival.Durrok>Zephra.1')).toBe('Fast, but I was already here.');
    expect(quoteText('rival.Quarrak>Wispera.1')).toBe('Light as air. Gone as air.');
    expect(quoteText('rival.Treenoc>Curomo.1')).toBe('Drink deep. I will grow from it.');
    expect(quoteText('rival.Fiara>Treenoc.1')).toBe('You grow. I burn. Guess which wins.');
  });
});
