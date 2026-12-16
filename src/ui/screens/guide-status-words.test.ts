import { describe, expect, it } from 'vitest';
import { LESSONS } from './help-guide';
import { STATUS_WORD_SKIP, statusWordCards } from './guide-data';

// The Guide's "Status words" section duplicates the chip words (src/ui may not import game/hud); this pins them to STATUS_WORD.
// The source is read as text (?raw): importing status-icons would pull the HUD modules into a ui test.
const raw = import.meta.glob<string>('../../game/hud/status-icons.ts', { query: '?raw', import: 'default', eager: true });
const src = Object.values(raw)[0] ?? '';

function chipWords(): string[] {
  const m = /export const STATUS_WORD[^=]*= \{([^}]+)\}/.exec(src);
  if (!m?.[1]) throw new Error('STATUS_WORD not found in status-icons.ts');
  return [...m[1].matchAll(/\]: '([A-Z]+)'/g)].map((x) => x[1] ?? '');
}

/** Arcade-only chips are labelled inline in status-icons.ts (not via STATUS_WORD); read the `label: '...'` literals as text. */
function chipLabels(): string[] {
  return [...new Set([...src.matchAll(/label: '([A-Z ]+)'/g)].map((x) => x[1] ?? ''))];
}

describe('Guide status words', () => {
  it('every STATUS_WORD value has a Guide card, a Help lesson mention, or a documented skip', () => {
    const words = chipWords();
    expect(words).toHaveLength(22);
    const cards = statusWordCards().map((c) => c.word);
    const help = LESSONS.map((l) => l.text).join(' ');
    const missing = words.filter((w) => !cards.includes(w) && !help.includes(w) && !(w in STATUS_WORD_SKIP));
    expect(missing).toEqual([]);
  });

  it('every inline chip label has a Guide card, a Help lesson mention, or a documented skip', () => {
    const labels = chipLabels();
    expect(labels.length).toBeGreaterThanOrEqual(6);
    const cards = statusWordCards().map((c) => c.word);
    const help = LESSONS.map((l) => l.text).join(' ');
    const missing = labels.filter((w) => !cards.includes(w) && !help.includes(w) && !(w in STATUS_WORD_SKIP));
    expect(missing).toEqual([]);
  });

  it('cards name real chip words, each with one plain sentence and no banned words', () => {
    const words = [...chipWords(), ...chipLabels()];
    for (const c of statusWordCards()) {
      expect(words, c.word).toContain(c.word);
      expect(c.text.length, c.word).toBeGreaterThan(10);
      expect(c.text, c.word).not.toMatch(/classic|arcade|ruleset|capture/i);
    }
  });
});
