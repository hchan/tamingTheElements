import { describe, expect, it } from 'vitest';
import { FORBIDDEN_ONLINE_WORDS_RE } from '../../ui/forbidden-words-testkit';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { boardMenuOption } from './board-menu-option';

describe('boardMenuOption', () => {
  it('is off by default on both screens', () => {
    expect(DEFAULT_UI_FLAGS.boardMenu).toBe(false);
    expect(boardMenuOption(DEFAULT_UI_FLAGS, 'versus')).toBeNull();
    expect(boardMenuOption(DEFAULT_UI_FLAGS, 'tour')).toBeNull();
  });
  it('shows a Board toggle when the flag is on, with no banned words', () => {
    for (const screen of ['versus', 'tour'] as const) {
      const o = boardMenuOption({ boardMenu: true }, screen);
      if (!o) throw new Error('expected an option');
      expect(o.label).toBe('Board');
      expect(`${o.label} ${o.sub}`).not.toMatch(FORBIDDEN_ONLINE_WORDS_RE);
    }
  });
});
