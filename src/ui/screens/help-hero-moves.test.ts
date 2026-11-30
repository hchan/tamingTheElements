import { describe, expect, it } from 'vitest';
import { heroMoves } from './help-moves';
import { heroMoveLines, moveNoteText } from './help-hero-moves';

describe('help hero move lines', () => {
  it('gives every playable move a what-it-does line and a tip, with no banned words', () => {
    for (const h of heroMoves()) {
      const lines = heroMoveLines(h.id);
      expect(lines.length).toBe(h.moves.length);
      for (const m of lines) {
        expect(m.line, `${h.id} ${m.name}`).not.toBe('');
        expect(moveNoteText(m)).toContain('Try: ');
        expect(moveNoteText(m)).not.toMatch(/classic|arcade|ruleset|capture/i);
      }
    }
  });
});
