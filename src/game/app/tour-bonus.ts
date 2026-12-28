import { bonusElementFor, bonusTier } from './bonus-stage-model';
import { grantReward } from './bonus-stage-store';
import { bonusStageView, withBonusRewards } from './bonus-stage-view';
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

/** The Bonus Stage earned at `wins` tour wins, then its result card with the medal. Returns the stage's view and stop. */
export function tourBonus(wins: number, storage: TourStorage | undefined, on: TourBonusHooks): ReturnType<typeof bonusStageView> {
  return bonusStageView({
    element: bonusElementFor(wins),
    onDone: (final) => {
      const tier = bonusTier(final.score);
      on.ended();
      const grant = grantReward(storage, tier);
      on.show(withBonusRewards(bonusResultCard(final, tier, on.next), tier, grant));
      document.getElementById('bonusContinue')?.focus();
    },
  });
}
