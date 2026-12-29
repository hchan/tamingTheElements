// Aggregation, pairings and the round-robin tournament of the match runner (split from run-match.ts; pure move).
import { getCharacter } from '../../src/core/data/characters';
import type { Element } from '../../src/core/data/elements';
import { characterId } from '../../src/core/data/ids';
import { runMatch } from './run-match-sim';
import {
  type AgentKind,
  type EndReason,
  type MatchResult,
  MATRIX_ELEMENTS,
  RACES,
  type Ruleset,
  lineUpOf,
  matchSeed,
  r3,
} from './run-match-types';
import { type StyleSummary, styleSummary } from './style-summary';

/** Wilson 95% score interval for `successes` of `n`. */
export function wilson95(successes: number, n: number): [number, number] {
  if (n === 0) return [0, 1];
  const z = 1.96;
  const p = successes / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const centre = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

export interface PairingSummary {
  readonly a: string;
  readonly b: string;
  readonly agents: readonly [AgentKind, AgentKind];
  readonly matches: number;
  readonly winsA: number;
  readonly winsB: number;
  readonly draws: number;
  /** Draws count half. */
  readonly winRateA: number;
  readonly winRateCI95: readonly [number, number];
  readonly meanTicks: number;
  readonly endReasons: Readonly<Record<EndReason, number>>;
  readonly stalemateRate: number;
  readonly damageByAbility: Readonly<Record<string, number>>;
  /** Share of all damage dealt, per ability id. */
  readonly damageShare: Readonly<Record<string, number>>;
}

export function summarize(
  a: string,
  b: string,
  agents: readonly [AgentKind, AgentKind],
  results: readonly MatchResult[],
): PairingSummary {
  const n = results.length;
  const winsA = results.filter((r) => r.winner === 'a').length;
  const winsB = results.filter((r) => r.winner === 'b').length;
  const draws = n - winsA - winsB;
  const score = winsA + draws / 2;
  const endReasons: Record<EndReason, number> = { ko: 0, timeout: 0, stalemate: 0 };
  const dmg: Record<string, number> = {};
  for (const r of results) {
    endReasons[r.endReason]++;
    for (const [k, v] of Object.entries(r.damageByAbility)) dmg[k] = (dmg[k] ?? 0) + v;
  }
  const total = Object.values(dmg).reduce((x, y) => x + y, 0);
  const [lo, hi] = wilson95(score, n);
  return {
    a,
    b,
    agents,
    matches: n,
    winsA,
    winsB,
    draws,
    winRateA: n === 0 ? 0 : r3(score / n),
    winRateCI95: [r3(lo), r3(hi)],
    meanTicks: n === 0 ? 0 : r3(results.reduce((x, r) => x + r.ticks, 0) / n),
    endReasons,
    stalemateRate: n === 0 ? 0 : r3(endReasons.stalemate / n),
    damageByAbility: Object.fromEntries(Object.entries(dmg).map(([k, v]) => [k, r3(v)])),
    damageShare: Object.fromEntries(Object.entries(dmg).map(([k, v]) => [k, total === 0 ? 0 : r3(v / total)])),
  };
}

export interface PairingOptions {
  readonly a: string;
  readonly b: string;
  readonly agents: readonly [AgentKind, AgentKind];
  readonly seeds: number;
  readonly seed: number;
  /** First seed index played (default 0): a chunk of a larger run plays exactly the matches `seedFrom .. seedFrom + seeds - 1` of it. */
  readonly seedFrom?: number;
  readonly level: number;
  readonly difficulty: number;
  readonly maxTicks?: number;
  readonly stalemateTicks?: number;
  readonly ruleset?: Ruleset;
  readonly teamSize?: 1 | 2 | 3;
  readonly aiLevel?: number;
  readonly noTraps?: boolean;
  readonly cc?: boolean;
  readonly races?: readonly string[];
}

export function runPairing(o: PairingOptions): { summary: PairingSummary; results: MatchResult[] } {
  const results: MatchResult[] = [];
  const from = o.seedFrom ?? 0;
  for (let i = from; i < from + o.seeds; i++) {
    results.push(
      runMatch({
        raceA: o.a,
        raceB: o.b,
        agentA: o.agents[0],
        agentB: o.agents[1],
        seed: matchSeed(o.seed, i),
        level: o.level,
        difficulty: o.difficulty,
        aIsTeam0: i % 2 === 0,
        ...(o.maxTicks === undefined ? {} : { maxTicks: o.maxTicks }),
        ...(o.stalemateTicks === undefined ? {} : { stalemateTicks: o.stalemateTicks }),
        ...(o.ruleset === undefined ? {} : { ruleset: o.ruleset }),
        ...(o.teamSize === undefined ? {} : { teamSize: o.teamSize }),
        ...(o.aiLevel === undefined ? {} : { aiLevel: o.aiLevel }),
        ...(o.noTraps === true ? { noTraps: true } : {}),
        ...(o.cc === true ? { cc: true } : {}),
        ...(o.races === undefined ? {} : { races: o.races }),
      }),
    );
  }
  return { summary: summarize(o.a, o.b, o.agents, results), results };
}

// ---------------------------------------------------------------------------------------------
// Tournament
// ---------------------------------------------------------------------------------------------

export interface MatrixCell {
  readonly games: number;
  /** Score of the row element against the column element (draws count half). */
  readonly winRate: number;
}

export interface TournamentSummary {
  readonly races: readonly string[];
  readonly seedsPerPairing: number;
  readonly matches: number;
  readonly ranking: readonly {
    readonly race: string;
    readonly element: Element;
    readonly games: number;
    readonly score: number;
    readonly winRate: number;
  }[];
  readonly pairs: readonly PairingSummary[];
  readonly matrix: { readonly elements: readonly Element[]; readonly cells: readonly (readonly MatrixCell[])[] };
  /** Melee-vs-ranged report; only present when asked for (`withStyle`), so the default JSON stays byte-identical. */
  readonly styleMatrix?: StyleSummary;
}

/** The counts of a pairing that the tournament totals are built from (they add up across seed chunks). */
export type PairCounts = Pick<PairingSummary, 'a' | 'b' | 'matches' | 'winsA' | 'winsB' | 'draws' | 'endReasons'>;

/**
 * The round robin's pairings in play order. With `heroes`, only those where one of them plays on either side, as lead or
 * partner. A pairing's match seeds and sides do not depend on the others, so a kept pairing plays as in the full run.
 */
export function scheduledPairings(races: readonly string[], teamSize = 1, heroes?: readonly string[]): [string, string][] {
  const all = races.flatMap((a, i) => races.slice(i + 1).map((b): [string, string] => [a, b]));
  if (heroes === undefined) return all;
  return all.filter((pair) => pair.some((race) => lineUpOf(races, race, teamSize).some((h) => heroes.includes(h))));
}

/** With `heroes`, plays only their pairings: the totals of every other race are then partial. */
export function runTournament(
  o: Omit<PairingOptions, 'a' | 'b'>,
  races: readonly string[] = RACES,
  withStyle = false,
  heroes?: readonly string[],
): TournamentSummary {
  const pairs = scheduledPairings(races, o.teamSize, heroes).map(([a, b]) => runPairing({ ...o, races, a, b }).summary);
  return aggregateTournament(pairs, races, o, withStyle);
}

/** Totals of the played pairings: ranking, element matrix and (asked for) the style report. Pure: needs only the counts. */
export function aggregateTournament<P extends PairCounts>(
  pairs: readonly P[],
  races: readonly string[],
  o: Pick<PairingOptions, 'seeds' | 'teamSize'>,
  withStyle: boolean,
): Omit<TournamentSummary, 'pairs'> & { readonly pairs: readonly P[] } {
  const score = new Map<string, { games: number; score: number }>(races.map((r) => [r, { games: 0, score: 0 }]));
  const els = MATRIX_ELEMENTS;
  const acc = els.map(() => els.map(() => ({ games: 0, score: 0 })));
  const elementOf = (r: string): Element => getCharacter(characterId(r)).element;
  for (const p of pairs) {
    const sa = p.winsA + p.draws / 2;
    const sb = p.winsB + p.draws / 2;
    for (const [race, sc] of [[p.a, sa], [p.b, sb]] as const) {
      const row = score.get(race);
      if (row) {
        row.games += p.matches;
        row.score += sc;
      }
    }
    const ea = els.indexOf(elementOf(p.a));
    const eb = els.indexOf(elementOf(p.b));
    const ab = acc[ea]?.[eb];
    const ba = acc[eb]?.[ea];
    if (ab) {
      ab.games += p.matches;
      ab.score += sa;
    }
    if (ba) {
      ba.games += p.matches;
      ba.score += sb;
    }
  }
  const ranking = races
    .map((race) => {
      const row = score.get(race) ?? { games: 0, score: 0 };
      return {
        race,
        element: elementOf(race),
        games: row.games,
        score: row.score,
        winRate: row.games === 0 ? 0 : r3(row.score / row.games),
      };
    })
    .sort((x, y) => y.winRate - x.winRate || x.race.localeCompare(y.race));
  const teamSize = o.teamSize ?? 1;
  const teamOf = (race: string): readonly string[] => lineUpOf(races, race, teamSize);
  return {
    races,
    seedsPerPairing: o.seeds,
    matches: pairs.reduce((n, p) => n + p.matches, 0),
    ranking,
    pairs,
    matrix: {
      elements: els,
      cells: acc.map((row) => row.map((c) => ({ games: c.games, winRate: c.games === 0 ? 0 : r3(c.score / c.games) }))),
    },
    ...(withStyle ? { styleMatrix: styleSummary(pairs, ranking, teamSize > 1 ? teamOf : undefined) } : {}),
  };
}
