import type { CharacterId } from '@core/index';
import type { UiFlags } from '../platform/flags';
import { recordSurvivalWins, survivalBest } from '../platform/survival-best';
import { CHEATS_USED_NOTE, tester } from '../platform/tester/session';
import { arcadeRacesFor, type ArcadePick } from './arcade-pick';
import type { ArcadeResult } from './arcade-setup';
import { reasonFirst } from './gave-up-note';
import { loopingFoes, survivalAdvance, survivalAiLevel, survivalBestNote, survivalFoes, survivalShareLine, type SurvivalRun } from './survival-run';

/** What the Survival helpers need from the route's deps (a structural subset of `ArcadeVersusDeps`). */
export interface SurvivalDeps {
  readonly flags: Pick<UiFlags, 'seed'>;
  readonly now: () => number;
  /** Where the best Survival streak is kept (default: the browser store). */
  readonly survivalStore?: Parameters<typeof recordSurvivalWins>[1];
}

/** One Survival run: the foe line-up (indices into the races) for the player's hero, fixed by the run seed. */
export interface SurvivalCtx {
  readonly player: CharacterId;
  readonly stage: ArcadePick['stage'];
  readonly races: readonly CharacterId[];
  readonly foes: readonly number[];
  readonly run: SurvivalRun;
  /** The best streak from before this run (the stored best moves while the run is on). */
  readonly prevBest?: number;
  /** Watches the run for cheats since it began. */
  readonly cheated?: () => boolean;
}
export const SURVIVAL_LINEUP = 200;

/** The pause menu's line: a run lives only in its page. */
export const SURVIVAL_QUIT_NOTE = 'Quit to menu ends this Survival run.';

/** "Best: N wins" for the Survival caption; none until there is a streak. */
export const survivalBestCaption = (n: number): string | undefined => (n > 0 ? `Best: ${String(n)} ${n === 1 ? 'win' : 'wins'}` : undefined);

/** Round `ctx.run.round` as a 1v1 against the AI: that round's foe at that round's AI level. */
export function survivalPick(ctx: SurvivalCtx): ArcadePick {
  const foe = ctx.races[ctx.foes[(ctx.run.round - 1) % ctx.foes.length] as number] as CharacterId;
  return { player: ctx.player, enemy: foe, level: survivalAiLevel(ctx.run.round), ...(ctx.stage ? { stage: ctx.stage } : {}), ...(ctx.run.lifePm === undefined ? {} : { lifePm: ctx.run.lifePm }) };
}

/** Survival run for the picked hero, or undefined when that hero is not on offer. */
export function beginSurvival(deps: SurvivalDeps, picked: ArcadePick): SurvivalCtx | undefined {
  const races = arcadeRacesFor(window.location.search);
  if (!races.includes(picked.player)) return undefined;
  const foes = loopingFoes(survivalFoes(deps.flags.seed ?? deps.now() >>> 0, races.map((_, i) => i), races.indexOf(picked.player), SURVIVAL_LINEUP));
  return { player: picked.player, stage: picked.stage, races, foes, run: { round: 1, wins: 0, over: false } };
}

/** A round about to be played: pins the best from before the run, so storing a round at its knockout leaves "New best!" right. */
export const survivalRound = (deps: SurvivalDeps, ctx: SurvivalCtx): SurvivalCtx => ({ ...ctx, prevBest: ctx.prevBest ?? survivalBest(deps.survivalStore) });

/** At the knockout of a won round (the player may leave before `survivalStep`): the streak counts it. A defeat adds nothing. */
export function survivalWonRound(deps: SurvivalDeps, ctx: SurvivalCtx): void {
  if (!barred(ctx)) recordSurvivalWins(survivalAdvance(ctx.run, true).wins, deps.survivalStore);
}

const barred = (ctx: SurvivalCtx): boolean => tester.barsRecords(ctx.cheated?.());

/** After a Survival round: the next round on a win, else the finished run's share line. The best streak is stored after every round, so leaving mid-run keeps it. */
export function survivalStep(deps: SurvivalDeps, ctx: SurvivalCtx, r: ArcadeResult): { next?: SurvivalCtx; line: string; note?: string } {
  const run = survivalAdvance(ctx.run, r.outcome === 'win', r.lifePm);
  const prevBest = ctx.prevBest ?? survivalBest(deps.survivalStore);
  if (!barred(ctx)) recordSurvivalWins(run.wins, deps.survivalStore);
  if (!run.over) return { next: { ...ctx, run, prevBest }, line: '' };
  const stored = survivalBest(deps.survivalStore); // another tab may have stored a longer streak during the run
  // Blocked or full storage: the streak is gone with the page, so no record is claimed.
  const note = reasonFirst(r, barred(ctx) ? CHEATS_USED_NOTE : run.wins > stored ? 'Not saved: this browser blocks storage.' : survivalBestNote(run.wins, stored > run.wins ? stored : prevBest));
  return { line: survivalShareLine(run.wins), ...(note === undefined ? {} : { note }) };
}
