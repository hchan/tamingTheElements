// The pure half of the World Tour real-fights runner (`tour-real-fights.ts`): no app module that needs the DOM, so tests can
// import it.
import type { ArcadeAiLevel, ArcadeHandicap, ArcadePick } from '../../src/game/app/arcade-pick';
import { TOUR_STAGES } from '../../src/game/app/tour-model';

export interface FightStats {
  readonly finished: boolean;
  readonly outcome: 'win' | 'lose' | 'draw' | 'stuck';
  readonly ticks: number;
  readonly rounds: number;
  readonly timeOvers: number;
  /** Damage taken by the player's team (0) and the foe's (1), hazard hits included. */
  readonly taken: readonly [number, number];
  /** Of which from the stage hazard. */
  readonly hazardTaken: readonly [number, number];
  readonly hazardStrikes: number;
  readonly patches: number;
  readonly swaps: number;
  /** Longest run of ticks with no attack landing on anyone (hazard hits do not count): a foe that stops attacking shows here. */
  readonly quietTicks: number;
  /** The first hero's remaining life in permille (what Survival carries on). */
  readonly lifePm: number;
  /** The stage element the sim drew for the last round (1 fire, 2 water, 3 earth, 4 air). */
  readonly element: number;
}

/** The longest stretch with no hit, from the first tick to `end`: the lead-in and the stretch after the last hit count too. */
export function longestGap(hits: readonly number[], end: number): number {
  let last = 0;
  let gap = 0;
  for (const t of hits) {
    gap = Math.max(gap, t - last);
    last = t;
  }
  return Math.max(gap, end - last);
}

/** A stage's difficulty for a what-if run: the foe's AI level and the Versus handicap. */
export interface StageRule {
  readonly level: ArcadeAiLevel;
  readonly handicap: ArcadeHandicap;
}

/** Nine comma-separated `easy|normal|hard`, each with an optional `+up` (You up) or `+foeup` (Foe up), stage 1 first. */
export function parseCurve(text: string): readonly StageRule[] {
  const rules = text.split(',').map((token): StageRule => {
    const m = /^(easy|normal|hard)(\+up|\+foeup)?$/.exec(token);
    if (!m) throw new RangeError(`bad curve stage "${token}"`);
    return { level: m[1] as ArcadeAiLevel, handicap: m[2] === '+up' ? 'player-up' : m[2] === '+foeup' ? 'enemy-up' : 'even' };
  });
  if (rules.length !== TOUR_STAGES) throw new RangeError(`a curve has ${String(TOUR_STAGES)} stages, got ${String(rules.length)}`);
  return rules;
}

/** The pick of a what-if run: the stage's own pick with the rule's level and handicap in place of the model's. */
export function withRule(pick: ArcadePick, rule: StageRule): ArcadePick {
  const rest: ArcadePick = { ...pick, level: rule.level };
  delete (rest as { handicap?: ArcadeHandicap }).handicap;
  return rule.handicap === 'even' ? rest : { ...rest, handicap: rule.handicap };
}

/** The `i`th Daily date of a run, three days apart from 10 December, rolling over month and year ends. */
export const dailyDate = (i: number): string => new Date(Date.UTC(2026, 11, 10 + i * 3)).toISOString().slice(0, 10);

const median = (xs: readonly number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);

/** One report row over the fights of a stage and player kind. */
export function summarizeFights(rows: readonly FightStats[]): string {
  if (rows.length === 0) throw new RangeError('no fights');
  const n = rows.length;
  const count = (o: FightStats['outcome']): number => rows.filter((r) => r.outcome === o).length;
  const hz = (side: 0 | 1): number => Math.round((100 * sum(rows.map((r) => r.hazardTaken[side]))) / Math.max(1, sum(rows.map((r) => r.taken[side]))));
  return [
    `n=${String(n)} win=${String(count('win'))} lose=${String(count('lose'))} draw=${String(count('draw'))} stuck=${String(count('stuck'))}`,
    `rounds=${(sum(rows.map((r) => r.rounds)) / n).toFixed(1)} sec med=${String(Math.round(median(rows.map((r) => r.ticks)) / 50))} max=${String(Math.round(Math.max(...rows.map((r) => r.ticks)) / 50))}`,
    `timeOver=${String(sum(rows.map((r) => r.timeOvers)))} playerDmg med=${String(median(rows.map((r) => r.taken[1])))} foeDmg med=${String(median(rows.map((r) => r.taken[0])))} foeZero=${String(rows.filter((r) => r.taken[0] - r.hazardTaken[0] === 0).length)}`,
    `strikes=${(sum(rows.map((r) => r.hazardStrikes)) / n).toFixed(1)} hazPct=${String(hz(0))}/${String(hz(1))} patches=${(sum(rows.map((r) => r.patches)) / n).toFixed(1)} tags=${(sum(rows.map((r) => r.swaps)) / n).toFixed(1)}`,
    `quietMax=${String(Math.round(Math.max(...rows.map((r) => r.quietTicks)) / 50))}s`,
  ].join(' | ');
}
