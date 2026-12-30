import { describe, expect, it } from 'vitest';
import { FORBIDDEN_WORDS_RE } from '@ui/forbidden-words-testkit';
import { ABOUT_LINES } from './about';
import { MODES_COPY } from './help-guide';
import { MENU_ITEMS } from './main-menu';

describe('main menu and about player-facing words', () => {
  it('menu labels are the five player words', () => {
    expect(MENU_ITEMS.map((i) => i.label)).toEqual(['World Tour', 'Versus', 'Online', 'Settings', 'Help']);
  });

  it('every label and sub line is clean', () => {
    for (const i of MENU_ITEMS) {
      expect(i.label).not.toMatch(FORBIDDEN_WORDS_RE);
      expect(i.sub).not.toMatch(FORBIDDEN_WORDS_RE);
    }
  });

  it('the Online line offers a found opponent as well as a friend, as Help does', () => {
    const sub = MENU_ITEMS.find((i) => i.label === 'Online')?.sub ?? '';
    const help = MODES_COPY.find((t) => t.startsWith('Online:')) ?? '';
    for (const way of [/find an opponent/i, /play a friend/i]) {
      expect(help).toMatch(way);
      expect(sub).toMatch(way);
    }
  });

  it('every about line is clean', () => {
    expect(ABOUT_LINES.length).toBeGreaterThan(0);
    for (const line of ABOUT_LINES) expect(line).not.toMatch(FORBIDDEN_WORDS_RE);
  });
});
