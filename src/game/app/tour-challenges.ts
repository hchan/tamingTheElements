import type { CharacterId } from '@core/index';
import { raceLabel } from '@ui/screens/arcade-versus';
import { dailyResultRow } from '@ui/screens/daily-result-row';
import { tourCardView } from '@ui/screens/tour';
import { ARCADE_RACES, type ArcadePick } from './arcade-pick';
import { dailyChallenge } from './daily-challenge';
import { dailyBestLine } from './daily-best-line';
import { dailyPick } from './daily-pick';
import { seedForStage } from './tour-match';

/** The Challenges card inside World Tour: the Daily Challenge on the lead hero (pure view; the fight lives in `tour.ts`). */

type Store = Parameters<typeof dailyBestLine>[1];

/** The lead hero from a picker value or a saved run, undefined when empty or unknown. */
export const leadHero = (raw: string | undefined): CharacterId | undefined => ARCADE_RACES.find((r) => r === raw);

/** The day's fight: `dailyPick` with the lead hero on the player's side (the foe is swapped to the day's hero when it is the lead), and the day's seed for the stage. */
export function dailyFight(lead: CharacterId, date: string): { readonly pick: ArcadePick; readonly seed: number } {
  const day = dailyPick(date);
  const enemy = day.enemy === lead ? day.player : day.enemy;
  const pick: ArcadePick = { ...day, player: lead, enemy };
  return { pick, seed: seedForStage(dailyChallenge(date).seed, pick.stage ?? '') };
}

const copyText = (text: string): Promise<void> => Promise.resolve().then(() => navigator.clipboard.writeText(text));

interface ChallengesOptions {
  readonly lead: CharacterId | undefined;
  readonly date: string;
  readonly store?: Store;
  /** The share line of a just-finished fight, shown as a result row above the buttons. */
  readonly result?: string;
  readonly onDaily: () => void;
  readonly onBack: () => void;
}

export function challengesCard(o: ChallengesOptions): HTMLElement {
  const day = o.lead ? dailyFight(o.lead, o.date) : undefined;
  const best = dailyBestLine(o.date, o.store) ?? '';
  const card = tourCardView({
    id: 'tourChallengesCard',
    heading: 'Challenges',
    lines: [
      day
        ? `Daily Challenge: ${raceLabel(day.pick.player)} against ${raceLabel(day.pick.enemy)}. ${best}`
        : 'Daily Challenge: pick Hero 1 (lead) on the team screen first.',
    ],
    actions: [
      { id: 'tourDaily', label: day ? 'Daily Challenge' : 'Daily Challenge (needs a lead hero)', disabled: !day, onClick: o.onDaily },
      { id: 'tourChallengesBack', label: 'Back', onClick: o.onBack },
    ],
  });
  if (o.result !== undefined) {
    const row = dailyResultRow(o.result, copyText);
    const actions = card.lastElementChild;
    if (actions) actions.before(row);
    else card.append(row);
  }
  return card;
}
