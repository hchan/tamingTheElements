import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, ENGLISH_QUOTES, QUOTE_LOCALES, quoteText } from './win-quotes-locale';

import { FORBIDDEN_WORDS_RE as BANNED } from '../forbidden-words-testkit';

describe('win-quotes-locale', () => {
  afterEach(() => {
    delete QUOTE_LOCALES['xx'];
  });

  it('registers English as the default locale', () => {
    expect(DEFAULT_LOCALE).toBe('en');
    expect(QUOTE_LOCALES[DEFAULT_LOCALE]).toBe(ENGLISH_QUOTES);
  });

  it('has non-empty text for every id and well-formed ids', () => {
    for (const [id, text] of Object.entries(ENGLISH_QUOTES)) {
      expect(id).toMatch(/^(win\.\w+\.\d+|rival\.\w+>\w+\.\d+|loss\.\d+)$/);
      expect(text.trim().length, id).toBeGreaterThan(0);
    }
  });

  it('has three win quotes per hero and three loss quotes', () => {
    const heroes = new Set(
      Object.keys(ENGLISH_QUOTES)
        .filter((k) => k.startsWith('win.'))
        .map((k) => k.split('.')[1]),
    );
    for (const h of heroes) {
      for (const n of ['0', '1', '2']) {
        const id = ['win', String(h), n].join('.');
        expect(ENGLISH_QUOTES[id], id).toMatch(/\S/);
      }
    }
    for (const n of ['0', '1', '2']) expect(ENGLISH_QUOTES['loss.' + n]).toMatch(/\S/);
  });

  it('never shows banned player-facing words', () => {
    for (const [id, text] of Object.entries(ENGLISH_QUOTES)) expect(text, id).not.toMatch(BANNED);
  });

  it('returns English text by default and for unknown locales', () => {
    expect(quoteText('loss.1')).toBe('Not enough. Not yet.');
    expect(quoteText('loss.1', 'zz')).toBe('Not enough. Not yet.');
  });

  it('returns empty string for unknown ids', () => {
    expect(quoteText('win.Nobody.0')).toBe('');
  });

  it('ignores inherited prototype keys for ids and locales', () => {
    for (const k of ['constructor', '__proto__', 'toString']) expect(quoteText(k), k).toBe('');
    expect(quoteText('x', 'toString')).toBe('');
    expect(quoteText('loss.0', 'constructor')).toBe(quoteText('loss.0'));
    expect(quoteText('loss.0', '__proto__')).toBe(quoteText('loss.0'));
  });

  it('uses a registered locale and falls back per missing id', () => {
    QUOTE_LOCALES['xx'] = { 'loss.1': 'XX' };
    expect(quoteText('loss.1', 'xx')).toBe('XX');
    expect(quoteText('loss.0', 'xx')).toBe(ENGLISH_QUOTES['loss.0']);
  });
});
