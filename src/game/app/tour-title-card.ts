import { cap } from '../platform/text';
import { TOUR_STAGES, type TourStage } from './tour-model';

/**
 * World Tour stage title card text (ideas/done/sf-grand-master-bosses.md): pure view helper, no sim number reads it.
 * The final stage is the boss fight and gets a boss card with its own kicker and warning line; the other eight get a plain
 * "Stage n of 9" card. `splashView` (tour-cards.ts) shows it.
 */
interface TourTitleCard {
  readonly kicker: string;
  readonly title: string;
  readonly subtitle: string;
  readonly boss: boolean;
}


/** `continues` is what the run has left: a lost boss fight can be retried while any remain (`useContinue`). */
export function tourTitleCard(stage: TourStage, continues: number): TourTitleCard {
  const boss = stage.index >= TOUR_STAGES - 1;
  if (boss) {
    const subtitle = `The last boss waits alone.${continues > 0 ? '' : ' There is no second chance.'}`;
    return { kicker: 'Final stage', title: 'The Eternal Void', subtitle, boss };
  }
  const left = TOUR_STAGES - 1 - stage.index;
  return {
    kicker: `Stage ${String(stage.index + 1)} of ${String(TOUR_STAGES)}`,
    title: `${cap(stage.location)} arena`,
    subtitle: left === 1 ? 'One fight left before the Void.' : `${String(left)} fights until the Void.`,
    boss,
  };
}
