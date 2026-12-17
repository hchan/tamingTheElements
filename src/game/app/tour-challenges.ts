import type { CharacterId } from '@core/index';
import { raceLabel } from '@ui/screens/arcade-versus';
import { dailyResultRow } from '@ui/screens/daily-result-row';
import { tourCardView } from '@ui/screens/tour';
import { ARCADE_RACES, type ArcadePick } from './arcade-pick';
import { dailyChallenge } from './daily-challenge';
import { dailyBestLine } from './daily-best-line';
import { dailyPick } from './daily-pick';
import { seedForStage } from './tour-match';
import { SURVIVAL_LINEUP, survivalBestCaption, type SurvivalCtx } from './arcade-survival';
import { survivalFoes } from './survival-run';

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

/** A Survival run for the lead hero over every hero on offer, the foe chain fixed by `seed`. */
export function beginTourSurvival(lead: CharacterId, seed: number): SurvivalCtx {
  const races = ARCADE_RACES;
  const foes = survivalFoes(seed, races.map((_, i) => i), races.indexOf(lead), SURVIVAL_LINEUP);
  return { player: lead, stage: undefined, races, foes, run: { round: 1, wins: 0, over: false } };
}

/** The sim seed of a Survival round: the run seed offset per round, so each fight differs and the run replays the same way. */
export const survivalRoundSeed = (seed: number, round: number): number => (seed + Math.imul(round, 7919)) >>> 0;

const copyText = (text: string): Promise<void> => Promise.resolve().then(() => navigator.clipboard.writeText(text));

interface ChallengesOptions {
  readonly lead: CharacterId | undefined;
  readonly date: string;
  readonly store?: Store;
  /** The share line of a just-finished fight, shown as a result row above the buttons. */
  readonly result?: string;
  /** Beside the result line (not copied), e.g. "New best!". */
  readonly resultNote?: string;
  /** The best Survival streak (0 = none yet). */
  readonly survivalBest?: number;
  readonly onSurvival?: () => void;
  readonly onDaily: () => void;
  readonly onBack: () => void;
}

export function challengesCard(o: ChallengesOptions): HTMLElement {
  const day = o.lead ? dailyFight(o.lead, o.date) : undefined;
  const dailyBest = dailyBestLine(o.date, o.store) ?? '';
  // The just-played result is shown on its own row; do not print it a second time in the intro.
  const best = dailyBest === o.result ? '' : dailyBest;
  const survivalBest = survivalBestCaption(o.survivalBest ?? 0) ?? '';
  const card = tourCardView({
    id: 'tourChallengesCard',
    heading: 'Challenges',
    lines: [
      day
        ? `Daily Challenge: ${raceLabel(day.pick.player)} against ${raceLabel(day.pick.enemy)}. ${best}`.trim()
        : 'Daily Challenge: pick Hero 1 (lead) on the team screen first.',
      `Survival: fight one foe after another; the run ends on your first loss. ${survivalBest}`.trim(),
    ],
    actions: [
      { id: 'tourDaily', label: day ? 'Daily Challenge' : 'Daily Challenge (needs a lead hero)', disabled: !day, onClick: o.onDaily },
      { id: 'tourSurvival', label: day ? 'Survival' : 'Survival (needs a lead hero)', disabled: !day, onClick: () => { o.onSurvival?.(); } },
      { id: 'tourChallengesBack', label: 'Back', onClick: o.onBack },
    ],
  });
  if (o.result !== undefined) {
    const row = dailyResultRow(o.result, copyText, o.resultNote);
    const actions = card.lastElementChild;
    if (actions) actions.before(row);
    else card.append(row);
  }
  return card;
}
