import { getCharacter, type CharacterId } from '@core/index';
import { raceLabel } from '@ui/screens/arcade-versus';
import { dailyResultRow } from '@ui/screens/daily-result-row';
import { tourCardView } from '@ui/screens/tour';
import { ARCADE_RACES, type ArcadePick } from './arcade-pick';
import type { ArcadeResult } from './arcade-setup';
import { dailyChallenge } from './daily-challenge';
import { NOT_SAVED_NOTE, dailyBestLine } from './daily-best-line';
import { dailyPick, nextDailyStartMs } from './daily-pick';
import { settlePresses } from './settle-presses';
import { seedForStage } from './tour-match';
import { SURVIVAL_LINEUP, survivalBestCaption, type SurvivalCtx } from './arcade-survival';
import { loopingFoes, survivalFoes } from './survival-run';
import { CLIMB_RUNGS, climbFoes, climbMove, climbSeason, climbTier, climbYouUp } from './climb-model';
import { DAILY_KEY } from '../platform/daily-challenge-record';
import { SURVIVAL_KEY } from '../platform/survival-best';
import { CLIMB_KEY, climbRung, recordClimbRung } from '../platform/climb-record';
import { CHEATS_USED_NOTE, tester } from '../platform/tester/session';
import { watchStoredKey } from '../platform/storage/watch-stored-key';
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
  const foes = loopingFoes(survivalFoes(seed, races.map((_, i) => i), races.indexOf(lead), SURVIVAL_LINEUP));
  return { player: lead, stage: undefined, races, foes, run: { round: 1, wins: 0, over: false }, cheated: tester.cheatWatch() };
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
 * only when the browser would not keep it, and only until the store holds another one.
 */
export class LadderClimb {
  private unkept: { readonly season: string; readonly rung: number; readonly over: number } | undefined;

  constructor(private readonly store: Parameters<typeof climbRung>[1]) {}

  rung(season: string): number {
    const stored = climbRung(season, this.store);
    return this.unkept?.season === season && this.unkept.over === stored ? this.unkept.rung : stored;
  }

  /** One fight's move, made once; a fight that used cheats leaves the real rung alone. */
  fight(season: string): (outcome: ArcadeResult['outcome']) => LadderMove {
    const cheated = tester.cheatWatch();
    return storedOnce((outcome) => {
      if (!tester.barsRecords(cheated())) return this.move(season, outcome === 'win');
      const rung = this.rung(season);
      return { from: rung, to: rung, saved: false, barred: true };
    });
  }

  /** One fight's move, from the rung as it is now: another tab may have climbed since the fight began. */
  move(season: string, won: boolean): LadderMove {
    const from = this.rung(season);
    const to = climbMove(from, won);
    recordClimbRung(season, to, this.store);
    const over = climbRung(season, this.store);
    const saved = over === to;
    this.unkept = saved ? undefined : { season, rung: to, over };
    return { from, to, saved };
  }
}

interface LadderMove {
  readonly from: number;
  readonly to: number;
  /** False when the browser would not keep the new rung. */
  readonly saved: boolean;
  /** Cheats were used, so no rung moved. */
  readonly barred?: true;
}

/** Beside a Ladder result: which way the rung went, that it was not kept when it was not, and the season it counted for when `now` is another. */
export function ladderNote(won: boolean, { from, to, saved, barred }: LadderMove, season: string, now: string): string {
  if (barred) return CHEATS_USED_NOTE;
  const moved = won ? (to > from ? 'Up a rung!' : 'Top of the ladder!') : to < from ? 'Down a rung.' : 'No rung lost: this is the lowest rung of your tier.';
  const counted = now === season ? '' : ` The season changed during the fight: this counted for ${season}.`;
  return `${moved}${saved ? '' : ` ${NOT_SAVED_NOTE}`}${counted}`;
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

/** Puts the focus back on the button that was pressed, once the redrawn card is on the page; a mashed or held Enter does not start it. */
export function focusMoved(card: HTMLElement): void {
  const button = card.querySelector<HTMLElement>(`[aria-describedby="${MOVED_ID}"]`);
  settlePresses(button);
  button?.focus();
}

/** The second half of a double click on the card that was redrawn: it must not start what the first one only showed. */
const secondClick = (o: ChallengesOptions, e: Event | undefined): boolean => o.moved !== undefined && ((e as UIEvent | undefined)?.detail ?? 0) > 1;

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
  readonly onSurvival?: () => void;
  readonly onLadder?: () => void;
  readonly onDaily: () => void;
  readonly onBack: () => void;
}

function ladderText(season: string | undefined, rung: number): string {
  const climb = rung >= CLIMB_RUNGS ? 'you are at the top' : 'climb one rung per win';
  return `Ladder${season ? ` ${season}` : ''}: ${climb}, a loss drops you one, never below your tier. Rung ${String(rung)} of ${String(CLIMB_RUNGS)}${climbYouUp(rung) ? ', You up' : ''}.`;
}

/** The records the Challenges card prints. */
const SHOWN_KEYS = [CLIMB_KEY, SURVIVAL_KEY, DAILY_KEY];

/**
 * Another tab played: rewrites the open card's lines from `fresh`, a new drawing of it, so the focus and the result row stay
 * and a Ladder press starts the rung the card names. Returns a function that stops.
 */
export function followRecords(card: HTMLElement, fresh: () => HTMLElement): () => void {
  const lines = (c: HTMLElement): NodeListOf<Element> => c.querySelectorAll(':scope > p:not([role]), :scope > .tourPanelCard > p:not([role])');
  const rewrite = (): void => {
    const now = lines(fresh());
    lines(card).forEach((p, i) => { p.textContent = now[i]?.textContent ?? p.textContent; });
  };
  const stops = SHOWN_KEYS.map((key) => watchStoredKey(key, rewrite));
  return () => { for (const stop of stops) stop(); };
}

/** When the day after `date` starts, on the player's own clock. */
function nextDailyWords(date: string): string {
  const time = new Date(nextDailyStartMs(date)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return `The next one starts at ${time} your time.`;
}

export function challengesCard(o: ChallengesOptions): HTMLElement {
  const day = o.lead ? dailyFight(o.lead, o.date) : undefined;
  const dailyBest = dailyBestLine(o.date, o.store) ?? '';
  // The just-played result is shown on its own row; do not print it a second time in the intro.
  const best = dailyBest === o.result ? '' : dailyBest;
  const streak = survivalBestCaption(o.survivalBest ?? 0) ?? '';
  const survivalBest = o.resultNote?.endsWith(streak) ? '' : streak; // a run that did not beat it says it on its result row
  const ladderLine = ladderText(o.season, o.ladderRung ?? 1);
  const lines = [
    day
      ? `Daily Challenge: ${raceLabel(day.pick.player)} against ${raceLabel(day.pick.enemy)}. ${dailyTwist(o.date).label}. ${nextDailyWords(o.date)} ${best}`.trim()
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
      { id: 'tourDaily', label: day ? 'Daily Challenge' : 'Daily Challenge (needs a lead hero)', disabled: !day, onClick: (e?: Event) => { if (secondClick(o, e)) return; if (o.clock && o.clock.today() !== o.date) o.clock.onMoved('day'); else o.onDaily(); } },
      { id: 'tourSurvival', label: day ? 'Survival' : 'Survival (needs a lead hero)', disabled: !day, onClick: () => { o.onSurvival?.(); } },
      { id: 'tourLadder', label: day ? 'Ladder' : 'Ladder (needs a lead hero)', disabled: !day, onClick: (e?: Event) => { if (secondClick(o, e)) return; if (o.clock && ladderSeason(o.clock.today()) !== ladderSeason(o.date)) o.clock.onMoved('season'); else o.onLadder?.(); } },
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
  return card;
}
