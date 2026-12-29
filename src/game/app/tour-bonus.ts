import { PAD_PRESS_EVENT } from '@ui/pad-nav';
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

/** How long the keys and pad buttons must rest before the card listens. */
const SETTLE_MS = 500;

/** The stage is played by pressing fast: an Enter, Space, A or B already on its way when the card appears is not an answer to it. */
function settlePresses(button: HTMLElement | null): void {
  let last = performance.now();
  const hold = (e: Event): void => {
    if (performance.now() - last < SETTLE_MS) e.preventDefault();
    last = performance.now();
  };
  button?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') hold(e);
  });
  button?.addEventListener(PAD_PRESS_EVENT, hold);
}

/** These cards draw their first action in gold, as the chosen one: it takes the focus, so Enter does what the card looks like it will. */
export function focusCardAction(view: HTMLElement): void {
  if (!['tourResume', 'tourLost', 'tourOver', 'tourChallengesCard'].includes(view.id)) return;
  const button = view.querySelector<HTMLElement>('.tourPanelCta');
  settlePresses(button); // the defeat card follows a fight by itself: a mashed Enter must not spend a continue
  button?.focus({ preventScroll: true });
}

/**
 * The Bonus Stage earned at `wins` tour wins, then its result card with the medal. Returns the stage's view and stop. A run
 * has three of them for four elements, so its `seed` says where the cycle starts.
 */
export function tourBonus(wins: number, storage: TourStorage | undefined, on: TourBonusHooks, seed = 0): ReturnType<typeof bonusStageView> {
  return bonusStageView({
    element: bonusElementFor(wins + (seed >>> 30) * 3),
    onDone: (final) => {
      const tier = bonusTier(final.score);
      on.ended();
      // Named by the run and its wins, so that the same stage finished in a second tab pays nothing.
      const grant = grantReward(storage, tier, `${String(seed)}:${String(wins)}`);
      on.show(withBonusRewards(bonusResultCard(final, tier, on.next), tier, grant));
      const button = document.getElementById('bonusContinue');
      settlePresses(button);
      button?.focus();
    },
  });
}
