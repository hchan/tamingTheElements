import { getCharacter, type CharacterId } from '@core/index';
import { raceLabel } from '@ui/screens/arcade-versus';
import { dailyResultRow } from '@ui/screens/daily-result-row';
import { tourCardView } from '@ui/screens/tour';
import { ARCADE_RACES, type ArcadePick } from './arcade-pick';
import type { ArcadeResult } from './arcade-setup';
import { dailyChallenge } from './daily-challenge';
import { NOT_SAVED_NOTE, dailyBestLine } from './daily-best-line';
import { dailyPick } from './daily-pick';
import { seedForStage } from './tour-match';
import { SURVIVAL_LINEUP, survivalBestCaption, type SurvivalCtx } from './arcade-survival';
import { survivalFoes } from './survival-run';
import { CLIMB_RUNGS, climbFoes, climbMove, climbSeason, climbTier, climbYouUp } from './climb-model';
import { climbRung, recordClimbRung } from '../platform/climb-record';
import { fnv1a } from './daily-challenge';
import { dailyTwist } from './daily-twist';

/** The Challenges card inside World Tour: the Daily Challenge on the lead hero (pure view; the fight lives in `tour.ts`). */

type Store = Parameters<typeof dailyBestLine>[1];

/** The lead hero from a picker value or a saved run, undefined when empty or unknown. */
export const leadHero = (raw: string | undefined): CharacterId | undefined => ARCADE_RACES.find((r) => r === raw);

/** The day's fight: `dailyPick` with the lead hero on the player's side (the foe is swapped to the day's hero when it is the lead), and the day's seed for the stage. */
export function dailyFight(lead: CharacterId, date: string): { readonly pick: ArcadePick; readonly seed: number } {
  const day = dailyPick(date);
  const enemy = day.enemy === lead ? day.player : day.enemy;
  const { level, handicap } = dailyTwist(date);
  const pick: ArcadePick = { ...day, player: lead, enemy, level, handicap };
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

/** The Ladder season of a date ("2026-S4"); falls back to a fixed id for text that is not a date. */
export const ladderSeason = (date: string): string => climbSeason(date) ?? 'season';

/** The Ladder fight on `rung`: the season's fixed foe for that rung at the rung's tier (with the player edge where `climbYouUp` says), and a seed fixed by season and rung (never the lead as foe). */
export function ladderFight(lead: CharacterId, season: string, rung: number): { readonly pick: ArcadePick; readonly seed: number } {
  const races = ARCADE_RACES;
  const foes = climbFoes(season, races.map((_, i) => i), races.indexOf(lead));
  const r = Math.min(CLIMB_RUNGS, Math.max(1, Math.floor(rung)));
  const enemy = races[foes[r - 1] as number] as CharacterId;
  const pick: ArcadePick = { player: lead, enemy, level: climbTier(r), ...(climbYouUp(r) ? { handicap: 'player-up' as const } : {}) };
  return { pick, seed: survivalRoundSeed(fnv1a(season), r) };
}

/**
 * The Ladder rung as this page knows it. The store is the truth, since another tab writes it too; a rung is remembered here
 * only when the browser would not keep it.
 */
export class LadderClimb {
  private unkept: { readonly season: string; readonly rung: number } | undefined;

  constructor(private readonly store: Parameters<typeof climbRung>[1]) {}

  rung(season: string): number {
    return this.unkept?.season === season ? this.unkept.rung : climbRung(season, this.store);
  }

  /** One fight's move, from the rung as it is now: another tab may have climbed since the fight began. */
  move(season: string, won: boolean): LadderMove {
    const from = this.rung(season);
    const to = climbMove(from, won);
    recordClimbRung(season, to, this.store);
    const saved = climbRung(season, this.store) === to;
    this.unkept = saved ? undefined : { season, rung: to };
    return { from, to, saved };
  }
}

interface LadderMove {
  readonly from: number;
  readonly to: number;
  /** False when the browser would not keep the new rung. */
  readonly saved: boolean;
}

/** Beside a Ladder result: which way the rung went, and that it was not kept when it was not. */
export function ladderNote(won: boolean, { from, to, saved }: LadderMove): string {
  const moved = won ? (to > from ? 'Up a rung!' : 'Top of the ladder!') : to < from ? 'Down a rung.' : 'No rung lost: this is the lowest rung of your tier.';
  return saved ? moved : `${moved} ${NOT_SAVED_NOTE}`;
}

/** A fight's result is stored once: at the knockout, or with the result when no knockout came first (Give up). */
export function storedOnce<T>(store: (outcome: ArcadeResult['outcome']) => T): (outcome: ArcadeResult['outcome']) => T {
  let stored: { readonly value: T } | undefined;
  return (outcome) => (stored ??= { value: store(outcome) }).value;
}

/** A card left up while the date changed (a night asleep, a changed clock) is redrawn before its fight starts. */
const MOVED = {
  day: { button: 'tourDaily', words: 'New day.' },
  season: { button: 'tourLadder', words: 'New season.' },
} as const;
const MOVED_ID = 'tourChallengesMoved';

/** Puts the focus back on the button that was pressed, once the redrawn card is on the page. */
export function focusMoved(card: HTMLElement): void {
  card.querySelector<HTMLElement>(`[aria-describedby="${MOVED_ID}"]`)?.focus();
}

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
  /** The Ladder rung reached this season (1 = the bottom) and the season id. */
  readonly ladderRung?: number;
  readonly season?: string;
  /** Set when the card replaces one drawn for an earlier day or season: the line saying so, and the button that was pressed. */
  readonly moved?: keyof typeof MOVED;
  /** The date now; when it is no longer `date` (or its season), a press calls `onMoved` instead of starting the fight. */
  readonly clock?: { readonly today: () => string; readonly onMoved: (moved: keyof typeof MOVED) => void };
  /** The stored numbers on the card, read again when another tab writes them. */
  readonly reread?: () => { readonly survivalBest: number; readonly ladderRung: number };
  readonly onSurvival?: () => void;
  readonly onLadder?: () => void;
  readonly onDaily: () => void;
  readonly onBack: () => void;
}

/** The records the Challenges card prints. */
const SHOWN_KEYS: readonly (string | null)[] = ['tte.climb', 'tte.survivalBest', 'tte.dailyChallengeBest'];

/**
 * A second tab played: rewrites the card's lines in place, so the focus and the result row stay and a Ladder press starts the
 * rung the card names. The listener drops itself at the first write after the card is gone.
 */
function followStored(card: HTMLElement, o: ChallengesOptions): void {
  const reread = o.reread;
  if (!reread) return;
  const changed = (e: StorageEvent): void => {
    if (!card.isConnected) window.removeEventListener('storage', changed);
    else if (SHOWN_KEYS.includes(e.key)) {
      const lines = challengesCard({ ...o, ...reread(), reread: undefined }).querySelectorAll(':scope > p, :scope > .tourPanelCard > p');
      card.querySelectorAll(':scope > p:not([role]), :scope > .tourPanelCard > p:not([role])').forEach((p, i) => { p.textContent = lines[i]?.textContent ?? p.textContent; });
    }
  };
  window.addEventListener('storage', changed);
}

export function challengesCard(o: ChallengesOptions): HTMLElement {
  const day = o.lead ? dailyFight(o.lead, o.date) : undefined;
  const dailyBest = dailyBestLine(o.date, o.store) ?? '';
  // The just-played result is shown on its own row; do not print it a second time in the intro.
  const best = dailyBest === o.result ? '' : dailyBest;
  const streak = survivalBestCaption(o.survivalBest ?? 0) ?? '';
  const survivalBest = o.resultNote?.endsWith(streak) ? '' : streak; // a run that did not beat it says it on its result row
  const rung = o.ladderRung ?? 1;
  const climb = rung >= CLIMB_RUNGS ? 'you are at the top' : 'climb one rung per win';
  const ladderLine = `Ladder${o.season ? ` ${o.season}` : ''}: ${climb}, a loss drops you one, never below your tier. Rung ${String(rung)} of ${String(CLIMB_RUNGS)}${climbYouUp(rung) ? ', You up' : ''}.`;
  const lines = [
    day
      ? `Daily Challenge: ${raceLabel(day.pick.player)} against ${raceLabel(day.pick.enemy)}. ${dailyTwist(o.date).label}. ${best}`.trim()
      : 'Daily Challenge: pick Hero 1 (lead) on the team screen first.',
    `Survival: fight one foe after another; the run ends on your first loss. Life left after a win carries into round 1 of the next fight only; later rounds start full. ${survivalBest}`.trim(),
    ladderLine,
  ];
  const moved = o.moved === undefined ? undefined : MOVED[o.moved];
  const movedLine = o.moved === 'season' ? 2 : 0;
  if (moved) lines[movedLine] = `${moved.words} ${lines[movedLine] ?? ''}`;
  const card = tourCardView({
    id: 'tourChallengesCard',
    heading: 'Challenges',
    panelElement: o.lead ? getCharacter(o.lead).element : 'void',
    lines,
    actions: [
      { id: 'tourDaily', label: day ? 'Daily Challenge' : 'Daily Challenge (needs a lead hero)', disabled: !day, onClick: () => { if (o.clock && o.clock.today() !== o.date) o.clock.onMoved('day'); else o.onDaily(); } },
      { id: 'tourSurvival', label: day ? 'Survival' : 'Survival (needs a lead hero)', disabled: !day, onClick: () => { o.onSurvival?.(); } },
      { id: 'tourLadder', label: day ? 'Ladder' : 'Ladder (needs a lead hero)', disabled: !day, onClick: () => { if (o.clock && ladderSeason(o.clock.today()) !== ladderSeason(o.date)) o.clock.onMoved('season'); else o.onLadder?.(); } },
      { id: 'tourChallengesBack', label: 'Back', onClick: o.onBack },
    ],
  });
  if (moved) {
    const said = card.querySelectorAll('p')[movedLine];
    if (said) said.id = MOVED_ID;
    card.querySelector(`#${moved.button}`)?.setAttribute('aria-describedby', MOVED_ID);
  }
  if (o.result !== undefined) {
    const row = dailyResultRow(o.result, copyText, o.resultNote);
    const actions = card.lastElementChild;
    if (actions) actions.before(row);
    else card.append(row);
  }
  followStored(card, o);
  return card;
}
