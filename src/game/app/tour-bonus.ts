import { tester } from '../platform/tester/session';
import { TOUR_ENDING_ID } from '@ui/screens/tour';
import { bonusElementFor, bonusTier } from './bonus-stage-model';
import { grantReward, savedRewards, type RewardGrant } from './bonus-stage-store';
import { bonusStageView, withBonusRewards } from './bonus-stage-view';
import { describeByCard, settlePresses } from './settle-presses';
import { bonusResultCard } from './tour-cards';
import type { TourStorage } from './tour-store';

/** What the Tour screen does around its Bonus Stage. */
interface TourBonusHooks {
  readonly show: (card: HTMLElement) => void;
  /** The stage has ended. Runs before the medal is given, so a reload can never give the medal twice. */
  readonly ended: () => void;
  /** Continue on the result card. */
  readonly next: () => void;
}

/** These cards draw their first action in gold, as the chosen one: it takes the focus, so Enter does what the card looks like it will. */
export function focusCardAction(view: HTMLElement): void {
  if (!['tourResume', 'tourLost', 'tourOver', 'tourChallengesCard', TOUR_ENDING_ID].includes(view.id)) return;
  const button = view.querySelector<HTMLElement>('.tourPanelCta, .tourFightCta'); // the victory card's gold one is the latter
  settlePresses(button); // the defeat card follows a fight by itself: a mashed Enter must not spend a continue
  if (view.id !== 'tourChallengesCard') describeByCard(view, button, 'h1, p:not([role], .srOnly, .tourVictoryKicker)');
  button?.focus({ preventScroll: true });
}

/** The card after a Survival run or a Ladder fight: focus on the mode just played, not the main button (Enter there would start the Daily Challenge). */
export function focusPlayed(view: HTMLElement | undefined, id: 'tourSurvival' | 'tourLadder'): void {
  const button = view?.querySelector<HTMLElement>(`#${id}`) ?? null;
  settlePresses(button);
  button?.focus({ preventScroll: true });
}

/** A stage card reached by itself from a fight or Bonus Stage: its Fight waits for the attack keys to rest. */
export function settleStageFight(view: HTMLElement | undefined): void {
  if (view?.id !== 'tourStage') return;
  const fight = view.querySelector<HTMLElement>('#tourFight');
  settlePresses(fight);
  describeByCard(view, fight, 'h1');
}

/**
 * The Bonus Stage earned at `wins` tour wins, then its result card with the medal. Returns the stage's view and stop. A run
 * has three of them for four elements, so its `seed` says where the cycle starts. A `cheated` run or tester mode stores no medal.
 */
export function tourBonus(wins: number, storage: TourStorage | undefined, on: TourBonusHooks, seed = 0, cheated?: boolean): ReturnType<typeof bonusStageView> {
  return bonusStageView({
    element: bonusElementFor(wins + (seed >>> 30) * 3),
    onDone: (final) => {
      const tier = bonusTier(final.score);
      on.ended();
      // Named by the run and its wins, so that the same stage finished in a second tab pays nothing.
      // Asked now, not when the stage opened: tester mode may have been turned off while it ran.
      // While tester mode is on the medal stays in page memory, so it is not saved either.
      const barred = tester.barsRecords(cheated) || tester.usesThrowawaySlot();
      const records = tester.runRecordStorage(storage, cheated);
      const paid = grantReward(records, tier, `${String(seed)}:${String(wins)}`);
      const grant: RewardGrant = barred ? { ...paid, totals: savedRewards(records), saved: tier === 'none', barred } : paid;
      on.show(withBonusRewards(bonusResultCard(final, tier, on.next), tier, grant));
      const button = document.getElementById('bonusContinue');
      settlePresses(button); // the stage is played by pressing fast
      button?.focus();
    },
  });
}
