// `pnpm fun:report`: plays AI-vs-AI matches and prints the fun metrics of docs/FUN-DESIGN.md section 4.
//   pnpm fun:report [--ruleset arcade] [--team-size 1|2] [--seeds 2] [--seed 1] [--level 1] [--roster legacy|released|full] [--all] [--json]
// By default a sample of RACES.length pairings (each race against the next); --all plays all 66. Writes out/fun-report.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { parseIntFlag } from './cli-flags';
import { type FunSummary, summarizeFun } from './fun-metrics';
import { FULL_RACES, RACES, RELEASED_RACES, type Ruleset, parseRuleOptions, runPairing } from './run-match';

export interface FunReportOptions {
  readonly ruleset: Ruleset;
  readonly teamSize: 1 | 2 | 3;
  readonly aiLevel: number;
  readonly seeds: number;
  readonly seed: number;
  readonly level: number;
  readonly all: boolean;
  /** Hero set the pairings and 2v2/3v3 partners run over; absent = legacy 12 (the fun-gates.json bands are calibrated to it). */
  readonly roster?: RosterName;
}

export type RosterName = 'legacy' | 'released' | 'full';

export function rosterRaces(roster: RosterName | undefined): readonly string[] {
  return roster === 'full' ? FULL_RACES : roster === 'released' ? RELEASED_RACES : RACES;
}

export function parseRoster(s: string | undefined): RosterName | undefined {
  if (s === undefined) return undefined;
  if (s !== 'legacy' && s !== 'released' && s !== 'full') throw new Error(`--roster must be legacy|released|full, got "${s}"`);
  return s;
}

export interface FunReport {
  readonly options: FunReportOptions;
  readonly overall: FunSummary;
  readonly pairs: readonly { readonly a: string; readonly b: string; readonly winsA: number; readonly winsB: number; readonly summary: FunSummary }[];
}

/** Scripted vs scripted; every pairing alternates sides on odd seeds (see run-match). Classic matches carry no fun metrics. */
export function funReport(o: FunReportOptions): FunReport {
  const pairs: [string, string][] = [];
  const races = rosterRaces(o.roster);
  races.forEach((a, i) => {
    if (o.all) races.slice(i + 1).forEach((b) => pairs.push([a, b]));
    else pairs.push([a, races[(i + 1) % races.length] ?? a]);
  });
  const all = [];
  const rows = [];
  for (const [a, b] of pairs) {
    const { summary, results } = runPairing({
      a, b, agents: ['scripted', 'scripted'], seeds: o.seeds, seed: o.seed, level: o.level, difficulty: 1,
      ruleset: o.ruleset, teamSize: o.teamSize, aiLevel: o.aiLevel, ...(o.roster === undefined ? {} : { races }),
    });
    const fun = results.flatMap((r) => (r.fun === undefined ? [] : [r.fun]));
    all.push(...fun);
    rows.push({ a, b, winsA: summary.winsA, winsB: summary.winsB, summary: summarizeFun(fun) });
  }
  return { options: o, overall: summarizeFun(all), pairs: rows };
}

/** Per-race win rate over the report's pairings (draws count half), in RACES order (races with no game are left out). */
export function raceWinRates(r: FunReport): Record<string, number> {
  const score = new Map<string, [number, number]>();
  for (const p of r.pairs) {
    const draws = r.options.seeds - p.winsA - p.winsB;
    for (const [race, won] of [[p.a, p.winsA], [p.b, p.winsB]] as const) {
      const row = score.get(race) ?? [0, 0];
      score.set(race, [row[0] + won + draws / 2, row[1] + r.options.seeds]);
    }
  }
  return Object.fromEntries(
    rosterRaces(r.options.roster).flatMap((race) => {
      const row = score.get(race);
      return row === undefined || row[1] === 0 ? [] : [[race, Math.round((row[0] / row[1]) * 1000) / 1000]];
    }),
  );
}

export interface FunBand {
  readonly metric: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly ok: boolean;
}

/**
 * The WP-arcade-numbers targets (FUN-DESIGN 2.13 and section 4), REPORT ONLY: printed, never asserted, so a bot or
 * seed change cannot make CI flaky (the tight nightly gates are WP-arcade-gates-tight). Race win rates are only judged
 * with `--all` (the default sample plays each race twice).
 */
export function funBands(r: FunReport): FunBand[] {
  const o = r.overall;
  const band = (metric: string, value: number, min: number, max: number): FunBand => ({ metric, value, min, max, ok: value >= min && value <= max });
  const rates = Object.values(raceWinRates(r));
  return [
    // 2v2 (tag team) rounds run longer: two heroes to wear down (WP-arcade-2v2-tune), and a stalemate up to 1% is tolerated.
    band('round median s', o.medianRoundSeconds, r.options.teamSize === 2 ? 45 : 25, r.options.teamSize === 2 ? 90 : 60),
    band('time-over rate', o.timeOverRate, 0, 0.15),
    band('stalemate rate', o.stalemateRate, 0, r.options.teamSize === 2 ? 0.01 : 0),
    band('first hit median s', o.medianFirstHitSeconds, 0, 4),
    band('combo median hits', o.medianComboHits, 2, 4),
    band('combo p90 hits', o.p90ComboHits, 0, 8),
    ...(r.options.all && rates.length > 0
      ? [band('worst race win rate', Math.min(...rates), 0.35, 0.65), band('best race win rate', Math.max(...rates), 0.35, 0.65)]
      : []),
  ];
}

export function formatFunReport(r: FunReport): string {
  const o = r.overall;
  const rates = Object.entries(raceWinRates(r));
  return [
    `Fun report: ${r.options.ruleset}, team size ${String(r.options.teamSize)}, ${String(o.matches)} matches (${String(r.pairs.length)} pairings x ${String(r.options.seeds)} seeds)`,
    `  match length       median ${o.medianSeconds.toFixed(1)} s, p10 ${o.p10Seconds.toFixed(1)} s, p90 ${o.p90Seconds.toFixed(1)} s`,
    `  stalemate / timeout ${(o.stalemateRate * 100).toFixed(1)}% / ${(o.timeoutRate * 100).toFixed(1)}%`,
    `  rounds             ${String(o.rounds)}, length median ${o.medianRoundSeconds.toFixed(1)} s, p10 ${o.p10RoundSeconds.toFixed(1)} s, p90 ${o.p90RoundSeconds.toFixed(1)} s; time over ${(o.timeOverRate * 100).toFixed(1)}%; perfects ${String(o.perfects)}`,
    `  first hit          median ${o.medianFirstHitSeconds.toFixed(1)} s (per round)`,
    `  hits per combo     median ${String(o.medianComboHits)}, p90 ${String(o.p90ComboHits)}, max ${String(o.maxComboHits)}`,
    `  damage diversity   median ${o.medianDiversity.toFixed(2)}, worst top source ${(o.maxTopSourceShare * 100).toFixed(0)}%`,
    `  lead changes       median ${String(o.medianLeadChanges)}`,
    `  counter-hit rate   ${(o.counterHitRate * 100).toFixed(1)}%; cap recoveries juggle ${String(o.jugglecapRecoveries)}, stun ${String(o.stuncapRecoveries)}`,
    `  dash/tag/super/clash/defence  ${[o.dashes, o.tags, o.supers, o.clashes, o.defence].join('/')} (zero until their work packages land)`,
    `  tags forced by a KO/voluntary  ${String(o.koTags)}/${String(o.tags - o.koTags)}`,
    `  guard/parry/perfect dodge/weather  ${[o.guards, o.parries, o.dodges, o.weathers].join('/')}`,
    `  weather per match  ${(o.weathers / Math.max(1, o.matches)).toFixed(2)}; first cast in a round, median ranged ${o.medianFirstWeatherRanged.toFixed(1)} s, melee ${o.medianFirstWeatherMelee.toFixed(1)} s`,
    `  traps placed/on a foe/timed out/puddle dried up/doused  ${[o.trapsPlaced, o.trapHits, o.trapTimeouts, o.trapPuddleDryups, o.trapDouses].join('/')}`,
    `  race win rates    ${rates.map(([race, w]) => `${race} ${(w * 100).toFixed(1)}%`).join(', ')}`,
    '  bands (report only):',
    ...funBands(r).map((b) => `    ${b.ok ? 'ok ' : 'OUT'} ${b.metric.padEnd(20)} ${String(Math.round(b.value * 1000) / 1000).padStart(7)} in [${String(b.min)}, ${String(b.max)}]`),
  ].join('\n');
}

export function main(argv: readonly string[]): number {
  try {
    const { values } = parseArgs({
      args: [...argv],
      options: {
        ruleset: { type: 'string' }, 'team-size': { type: 'string' }, 'ai-level': { type: 'string' },
        roster: { type: 'string' }, seeds: { type: 'string' }, seed: { type: 'string' }, level: { type: 'string' },
        all: { type: 'boolean' }, json: { type: 'boolean' },
      },
    });
    const rules = parseRuleOptions(values.ruleset ?? 'arcade', values['team-size'], values['ai-level']);
    const seeds = parseIntFlag('seeds', values.seeds, 2, 1, 10000);
    const seed = parseIntFlag('seed', values.seed, 1, 0, 0x7fffffff);
    const level = parseIntFlag('level', values.level, 1, 1, 1000);
    const report = funReport({
      ...rules, seeds, seed, level, all: values.all === true,
      ...(values.roster === undefined ? {} : { roster: parseRoster(values.roster) }),
    });
    mkdirSync('out', { recursive: true });
    writeFileSync('out/fun-report.json', JSON.stringify(report, null, 2));
    console.log(values.json === true ? JSON.stringify(report, null, 2) : formatFunReport(report));
    return 0;
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    return 2;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
