import { describe, expect, it } from 'vitest';
import { FORBIDDEN_ONLINE_WORDS_RE } from '@ui/forbidden-words-testkit';
import { BOARD_MENU_OPTION } from './board-menu-option';

describe('BOARD_MENU_OPTION', () => {
  it('is the Versus Board toggle, with no banned words', () => {
    expect(BOARD_MENU_OPTION).toEqual({
      id: 'boardToggle', label: 'Board', sub: 'Move heroes on a board; each clash is a fight', subOn: 'Heroes are drawn for you; you face the computer',
    });
    expect(`${BOARD_MENU_OPTION.label} ${BOARD_MENU_OPTION.sub} ${BOARD_MENU_OPTION.subOn}`).not.toMatch(FORBIDDEN_ONLINE_WORDS_RE);
  });
});
