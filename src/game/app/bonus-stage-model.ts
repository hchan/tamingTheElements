/**
 * Bonus stage (World Tour): after every third tour win, a short timed round of smashing themed targets for score and a reward.
 * Pure model, no DOM, no Phaser, no sim state. Time is counted in ticks (the sim rate). Plain words only for players.
 */
import { TICK_MS } from '@core/menu-index';

export type BonusElement = 'ice' | 'earth' | 'fire' | 'air';
type BonusTargetKind = 'barrel' | 'crystal';

export const BONUS_TICKS_PER_SECOND = 1000 / TICK_MS;
/** A bonus stage follows every third tour win. */
const BONUS_EVERY_N_WINS = 3;
/** Stage length: 20 seconds in ticks. */
export const BONUS_STAGE_TICKS = 20 * BONUS_TICKS_PER_SECOND;
export const BONUS_ELEMENTS: readonly BonusElement[] = ['ice', 'earth', 'fire', 'air'];

const BONUS_POINTS: Readonly<Record<BonusTargetKind, number>> = { barrel: 100, crystal: 250 };

/** Which target kinds each element offers, with how many of each spawn. */
export const BONUS_TARGETS: Readonly<Record<BonusElement, readonly { readonly kind: BonusTargetKind; readonly count: number }[]>> = {
  ice: [{ kind: 'crystal', count: 6 }, { kind: 'barrel', count: 4 }],
  earth: [{ kind: 'barrel', count: 8 }, { kind: 'crystal', count: 2 }],
  fire: [{ kind: 'barrel', count: 6 }, { kind: 'crystal', count: 4 }],
  air: [{ kind: 'crystal', count: 5 }, { kind: 'barrel', count: 5 }],
};

export type BonusTier = 'none' | 'bronze' | 'silver' | 'gold';
/** Minimum score for each tier, ascending. */
const BONUS_TIER_SCORE: Readonly<Record<Exclude<BonusTier, 'none'>, number>> = { bronze: 500, silver: 1000, gold: 1500 };

/** True when this tour win count (wins so far, including the one just earned) earns a bonus stage. */
export const bonusStageDue = (tourWins: number): boolean =>
  Number.isInteger(tourWins) && tourWins > 0 && tourWins % BONUS_EVERY_N_WINS === 0;

/** The element for the stage earned at this win count, cycling Ice, Earth, Fire, Air. */
export const bonusElementFor = (tourWins: number): BonusElement =>
  BONUS_ELEMENTS[Math.max(0, Math.floor(tourWins / BONUS_EVERY_N_WINS) - 1) % BONUS_ELEMENTS.length] ?? 'ice';

export interface BonusStageState {
  readonly element: BonusElement;
  readonly ticksLeft: number;
  readonly score: number;
  readonly smashed: number;
}

export const bonusStageStart = (element: BonusElement): BonusStageState => ({
  element,
  ticksLeft: BONUS_STAGE_TICKS,
  score: 0,
  smashed: 0,
});

export const bonusTotalTargets = (element: BonusElement): number =>
  BONUS_TARGETS[element].reduce((n, t) => n + t.count, 0);

export const bonusStageDone = (s: BonusStageState): boolean => s.ticksLeft <= 0 || s.smashed >= bonusTotalTargets(s.element);

/** Advance one tick; no-op once done. */
export const bonusStageTick = (s: BonusStageState): BonusStageState =>
  bonusStageDone(s) ? s : { ...s, ticksLeft: s.ticksLeft - 1 };

/** Smash one target; ignored once the stage is done. */
export const bonusStageSmash = (s: BonusStageState, kind: BonusTargetKind): BonusStageState =>
  bonusStageDone(s) ? s : { ...s, score: s.score + BONUS_POINTS[kind], smashed: s.smashed + 1 };

export const bonusTier = (score: number): BonusTier =>
  score >= BONUS_TIER_SCORE.gold ? 'gold' : score >= BONUS_TIER_SCORE.silver ? 'silver' : score >= BONUS_TIER_SCORE.bronze ? 'bronze' : 'none';

export const bonusTierLabel = (t: BonusTier): string =>
  t === 'gold' ? 'Gold' : t === 'silver' ? 'Silver' : t === 'bronze' ? 'Bronze' : 'No reward';
