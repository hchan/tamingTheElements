import { describe, expect, it, vi } from 'vitest';
import { getCharacter } from '@core/index';
import { ARCADE_RACES } from './arcade-pick';
import { challengesCard } from './tour-challenges';
import { bonusResultCard, lostCard, overCard, resumeCard } from './tour-cards';
import { currentStage } from './tour-match';
import { startRun, type TourRun } from './tour-model';

// Every World Tour card without a look of its own sits on the stage card's panel with one main button (tour-pick.css `.tourPanelCard`).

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

describe('tour game-over, Bonus Stage result and Challenges cards', () => {
  it.each([0, 8])('game over at stage index %i is a panel inside the page, textured with the stage element', (stage) => {
    const r = run({ stage, status: 'over' });
    const card = overCard(r, 'Stage', vi.fn());
    const panel = card.querySelector<HTMLElement>(':scope > .tourPanelCard');
    // Inside, not on the page: the page draws the lose art on its own ::before.
    expect(card.classList.contains('tourPanelCard')).toBe(false);
    expect(panel?.dataset['element']).toBe(currentStage(r).location);
    expect(panel?.querySelector('h1.heading')?.textContent).toBe('Game over');
    expect(panel?.querySelector('p')).not.toBeNull();
    expect(mains(card)).toEqual(['tourAgain']);
  });

  it.each([['ice', 'water'], ['fire', 'fire'], ['air', 'air'], ['earth', 'earth']] as const)('the %s Bonus Stage result wears the %s panel', (element, tile) => {
    const card = bonusResultCard({ element, ticksLeft: 0, smashed: 3, score: 600 }, 'bronze', vi.fn());
    expect(card.classList.contains('tourPanelCard')).toBe(true);
    expect(card.dataset['element']).toBe(tile);
    expect(mains(card)).toEqual(['bonusContinue']);
  });

  const challenges = (lead: Parameters<typeof challengesCard>[0]['lead']): HTMLElement =>
    challengesCard({ lead, date: '2026-12-27', onDaily: vi.fn(), onBack: vi.fn() });

  it('Challenges wears the lead hero element, with Daily Challenge as the main button', () => {
    const lead = ARCADE_RACES[0] as Parameters<typeof getCharacter>[0];
    const card = challenges(lead);
    expect(card.classList.contains('tourPanelCard')).toBe(true);
    expect(card.dataset['element']).toBe(getCharacter(lead).element);
    expect(mains(card)).toEqual(['tourDaily']);
  });

  it('Challenges with no lead hero wears the void panel, and Back is the main button', () => {
    const card = challenges(undefined);
    expect(card.dataset['element']).toBe('void');
    expect(mains(card)).toEqual(['tourChallengesBack']);
  });
});
