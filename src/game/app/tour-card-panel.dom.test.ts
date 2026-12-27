import { describe, expect, it, vi } from 'vitest';
import { ARCADE_RACES } from './arcade-pick';
import { lostCard, resumeCard } from './tour-cards';
import { currentStage } from './tour-match';
import { startRun, type TourRun } from './tour-model';

// The defeat and resume cards sit on the stage card's panel with one main button (tour-pick.css `.tourPanelCard`).

const run = (over: Partial<TourRun> = {}): TourRun => ({ ...startRun(ARCADE_RACES.slice(0, 3), 7), ...over });
const mains = (card: HTMLElement): string[] => [...card.querySelectorAll('.tourPanelCta')].map((b) => b.id);

describe('tour defeat and resume cards', () => {
  it.each([0, 3, 8])('at stage index %i both cards are panels textured with that stage element', (stage) => {
    const r = run({ stage, status: 'lost' });
    const cards = [lostCard(r, 'Stage', vi.fn(), vi.fn()), resumeCard(r, vi.fn(), vi.fn())];
    for (const card of cards) {
      expect(card.classList.contains('tourPanelCard')).toBe(true);
      expect(card.dataset['element']).toBe(currentStage(r).location);
      expect(card.querySelectorAll('.tourPanelActions button.menuButton').length).toBeGreaterThan(1);
    }
  });

  it('Continue is the main button of the defeat card', () => {
    expect(mains(lostCard(run({ status: 'lost' }), 'Stage 1', vi.fn(), vi.fn()))).toEqual(['tourContinue']);
  });

  it('with no continues left the main button is See results, not the disabled Continue', () => {
    expect(mains(lostCard(run({ status: 'lost', continues: 0 }), 'Stage 1', vi.fn(), vi.fn()))).toEqual(['tourGiveUp']);
  });

  it('Resume is the main button of the resume card', () => {
    expect(mains(resumeCard(run(), vi.fn(), vi.fn(), vi.fn()))).toEqual(['tourResumeRun']);
  });
});
