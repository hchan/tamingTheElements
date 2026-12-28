import { describe, expect, it } from 'vitest';
import { ARCADE_SNAG_SLOT, CHARACTERS, SNAG_NAME } from '@core/menu-index';
import { FORBIDDEN_WORDS_RE } from '@ui/forbidden-words-testkit';
import { findRace, raceRows } from './race';
import { SNAG_WORDS } from '../../game/platform/cleanse-info';

describe('race screen player-facing words', () => {
  it('has characters to check', () => {
    expect(CHARACTERS.length).toBeGreaterThan(0);
  });

  it.each(CHARACTERS.map((c) => [c.id] as const))('%s rows show no forbidden word', (id) => {
    const ch = findRace(id);
    expect(ch).toBeDefined();
    if (ch === undefined) return;
    const text = raceRows(ch)
      .flatMap(([label, value]) => [label, value])
      .join('\n');
    expect(text).not.toMatch(FORBIDDEN_WORDS_RE);
  });

  it('a hero with a Snag slot gets the Snag row', () => {
    const ch = CHARACTERS.find((c) => ARCADE_SNAG_SLOT[c.id] !== undefined);
    expect(ch).toBeDefined();
    if (ch === undefined) return;
    expect(raceRows(ch)).toContainEqual([SNAG_NAME, SNAG_WORDS]);
    expect(SNAG_NAME).toBe('Snag');
  });
});
