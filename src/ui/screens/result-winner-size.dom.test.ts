import { describe, expect, it } from 'vitest';
import type { CharacterId } from '@core/index';
import { arcadeResultsView, type ResultsViewOptions } from './arcade-versus-results';

// The winner is the larger figure on the result screen. Size comes from data-result (match-end.css, pinned by
// tests/repo/result-and-tour-cards-css.test.ts); whose card it is stays on matchEndMain/matchEndSide.

const show = (tone: NonNullable<ResultsViewOptions['tone']>): HTMLElement[] => {
  const page = arcadeResultsView({
    heading: 'h',
    summary: 's',
    tone,
    onRematch: () => undefined,
    onChange: () => undefined,
    winner: { id: 'fiara' as CharacterId, name: 'Fiara' },
    opponent: { id: 'treenoc' as CharacterId, name: 'Treenoc' },
  });
  return [...page.querySelectorAll<HTMLElement>('.matchEndCard')];
};
const results = (cards: HTMLElement[]): (string | undefined)[] => cards.map((c) => c.dataset['result']);

describe('result screen: who is shown large', () => {
  it('a win marks the first card as victor and the other as beaten', () => {
    expect(results(show('win'))).toEqual(['victor', 'beaten']);
  });

  it('a loss marks the player card as beaten and the opponent as victor', () => {
    const cards = show('loss');
    expect(results(cards)).toEqual(['beaten', 'victor']);
    expect(cards[0]?.classList.contains('matchEndMain')).toBe(true);
    expect(cards[1]?.classList.contains('matchEndSide')).toBe(true);
  });

  it('a draw marks neither', () => {
    expect(results(show('draw'))).toEqual([undefined, undefined]);
  });

  it('both faces use the painted Large portrait, not the small map strip', () => {
    for (const c of show('win')) expect(c.querySelector<HTMLElement>('.matchEndFace')?.style.backgroundImage).toMatch(/Large\.png/);
  });
});
