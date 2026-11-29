import { TOUR_STAGES, type TourStage } from './tour-model';

/**
 * World Tour stage title card text (ideas/brainstorm/sf-grand-master-bosses.md): pure view helper, no sim number reads it.
 * The final stage is the boss fight and gets a boss card with its own kicker and warning line; the other eight get a plain
 * "Stage n of 9" card. Wiring into the splash is a later slice.
 */
export interface TourTitleCard {
  readonly kicker: string;
  readonly title: string;
  readonly subtitle: string;
  readonly boss: boolean;
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export function tourTitleCard(stage: TourStage): TourTitleCard {
  const boss = stage.index >= TOUR_STAGES - 1;
  if (boss) {
    return { kicker: 'Final stage', title: 'The Eternal Void', subtitle: 'The last boss waits alone. There is no second chance.', boss };
  }
  const left = TOUR_STAGES - 1 - stage.index;
  return {
    kicker: `Stage ${String(stage.index + 1)} of ${String(TOUR_STAGES)}`,
    title: `${cap(stage.location)} arena`,
    subtitle: left === 1 ? 'One fight left before the Void.' : `${String(left)} fights until the Void.`,
    boss,
  };
}
