import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '@core/menu-index';
import { FORBIDDEN_WORDS_RE } from '@ui/forbidden-words-testkit';
import { descriptionLines, elementRelations } from './character-details';
import { WHEEL_ORDER } from './guide-data';

const MAX_LEVEL = 20;
const LEVELS = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);

describe('character details player-facing words', () => {
  it('covers every ability def', () => {
    expect(ALL_ABILITIES.length).toBeGreaterThan(0);
  });

  it.each(ALL_ABILITIES.map((a) => [a.id as string, a] as const))('%s lines are clean at every level', (_id, def) => {
    let checked = 0;
    for (const level of LEVELS) {
      const lines = descriptionLines(def, level);
      expect(lines.length).toBeGreaterThan(0);
      for (const line of lines) {
        expect(line.trim()).not.toBe('');
        expect(line).not.toMatch(FORBIDDEN_WORDS_RE);
        // The legacy misspelling ("Caputures") slips past the word list.
        expect(line).not.toMatch(/caputu/i);
      }
      checked += 1;
    }
    expect(checked).toBe(LEVELS.length);
  });

  it('element relations show no forbidden word', () => {
    expect(WHEEL_ORDER).toHaveLength(4);
    for (const element of WHEEL_ORDER) {
      const { strongAgainst, weakAgainst } = elementRelations(element);
      for (const e of [...strongAgainst, ...weakAgainst]) expect(e).not.toMatch(FORBIDDEN_WORDS_RE);
    }
  });
});
