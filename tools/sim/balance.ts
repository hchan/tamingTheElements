// Balance regression gate (`pnpm balance:compare`, `pnpm balance:record`). Node only; see docs/BALANCE.md.
// Runs the full scripted-vs-scripted tournament, reduces it to a small report and diffs it against the committed baseline.
// `--ruleset arcade` plays the Arcade tournament (ARCADE_PARAMS) against its own baseline (ARCADE_BASELINE_PATH).
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { writeAtomic } from '../assets/write-atomic';
import { ARCADE_MAX_TICKS, DEFAULT_MAX_TICKS, FULL_RACES, RACES, RELEASED_RACES, runTournament, scheduledPairings, type PairCounts, type TournamentSummary } from './run-match';
import { AI_KNOBS_ENV, aiKnobOverrideLabel } from './ai-knob-override';
import { heroesNote, heroesReport, parseHeroes, pickHeroes } from './balance-heroes';
import { SIM_FLAGS_ENV, simFlagOverrideLabel } from './sim-flag-override';
import { formatStyleDeltas, type StyleSummary, styleGateFindings } from './style-summary';

/** Parameters of the full tournament recorded in the baseline. Changing them means re-recording the baseline. */
export const FULL_PARAMS = {
  agents: ['scripted', 'scripted'],
  seeds: 16,
  seed: 1,
  level: 1,
  difficulty: 1,
  maxTicks: DEFAULT_MAX_TICKS,
} as const;

/**
 * The Arcade tournament (FUN-DESIGN 2.13, WP-arcade-numbers): the same round robin under `rulesetArcade`, the Arcade AI
 * at Normal (`aiLevel` 3) with its personality drawn per match, so every race meets every personality.
 * 64 seeds, not 16 (SIM 181): a hero's rate over 368 matches has a standard error near 2.6 points (1.3 at 64), enough to push one that sits inside the
 * 40-60 band across its edge.
 */
export const ARCADE_PARAMS = { ...FULL_PARAMS, seeds: 64, maxTicks: ARCADE_MAX_TICKS, ruleset: 'arcade', aiLevel: 3 } as const;

/**
 * The Arcade 2v2 (tag team) tournament (WP-arcade-2v2-tune): the Arcade round robin with a fixed partner per race
 * (`--team-size 2`) and the longer match cap of two heroes. Fewer seeds than 1v1 (a 2v2 match is about 4x the work).
 */
export const ARCADE_2V2_PARAMS = { ...ARCADE_PARAMS, seeds: 8, maxTicks: ARCADE_MAX_TICKS * 2, teamSize: 2 } as const;

/**
 * The Arcade 3v3 tournament (`--team-size 3`): the line-ups, match seeds and match cap of
 * `sim:match --tournament --ruleset arcade --team-size 3 --roster released`. No baseline is recorded yet (report only).
 */
export const ARCADE_3V3_PARAMS = { ...ARCADE_PARAMS, seeds: 8, maxTicks: ARCADE_MAX_TICKS * 3, teamSize: 3 } as const;

/**
 * The report-only full-roster Arcade 1v1 tournament (`--roster full`): all 24 non-void heroes, hidden ones included. A separate
 * object so the three released-set params above (serialized and pinned by tests) stay as they are.
 */
export const ARCADE_FULL_PARAMS = { ...ARCADE_PARAMS, roster: 'full' } as const;

/**
 * The report-only Hard-AI full-roster Arcade 1v1 tournament (`--ai-level hard`): `ARCADE_FULL_PARAMS` with the Arcade AI at
 * Hard (`aiLevel` 5), so Hard-only behaviour (the super-jump leap) can be measured. Its own object: the pinned params above
 * stay as they are.
 */
export const ARCADE_HARD_PARAMS = { ...ARCADE_FULL_PARAMS, aiLevel: 5 } as const;

export type BalanceParams =
  | typeof FULL_PARAMS | typeof ARCADE_PARAMS | (Omit<typeof ARCADE_2V2_PARAMS, 'seeds'> & { readonly seeds: number })
  | (Omit<typeof ARCADE_3V3_PARAMS, 'seeds'> & { readonly seeds: number }) | typeof ARCADE_FULL_PARAMS | typeof ARCADE_HARD_PARAMS;

/** Params as stored in a report: `simFlags` is present only when TTE_SIM_FLAGS forced flags for the run. */
export type ReportParams = BalanceParams & { readonly simFlags?: string; readonly aiKnobs?: string };

/** The balance:compare WARN line for a forced-flag run. */
export function forcedFlagsWarning(label: string): string {
  return `WARN: forced sim flags (${SIM_FLAGS_ENV}=${label}); the deltas below are not against the default flags`;
}

/** The params with the forced flags recorded; the very same object when there is no override (byte-identical reports). */
export function withForcedFlags<P extends BalanceParams>(
  params: P,
  label: string | undefined = simFlagOverrideLabel(),
  knobs: string | undefined = aiKnobOverrideLabel(),
): P | (P & { readonly simFlags?: string; readonly aiKnobs?: string }) {
  return label === undefined && knobs === undefined ? params : { ...params, ...(label === undefined ? {} : { simFlags: label }), ...(knobs === undefined ? {} : { aiKnobs: knobs }) };
}

/** A race may move by at most this much (absolute, 0.05 = 5 percentage points) before the compare fails. */
export const DEFAULT_TOLERANCE = 0.05;

export const BASELINE_PATH = 'tests/fixtures/balance/baseline.json';
export const ARCADE_BASELINE_PATH = 'tests/fixtures/balance/arcade-baseline.json';

export const ARCADE_2V2_BASELINE_PATH = 'tests/fixtures/balance/arcade-2v2-baseline.json';

/** Not recorded yet: a 3v3 run without this file prints the win rates and compares nothing. */
export const ARCADE_3V3_BASELINE_PATH = 'tests/fixtures/balance/arcade-3v3-baseline.json';

export const ARCADE_FULL_BASELINE_PATH = 'tests/fixtures/balance/arcade-full-baseline.json';

export const ARCADE_HARD_BASELINE_PATH = 'tests/fixtures/balance/arcade-hard-baseline.json';

export interface BalanceReport {
  readonly params: ReportParams;
  readonly matches: number;
  readonly stalemates: number;
  readonly timeouts: number;
  /** Per-race tournament win rate (draws count half), sorted by race id. */
  readonly winRates: Readonly<Record<string, number>>;
  /** Melee-vs-ranged summary (report-only gates). Written only by `balance:record`; baselines recorded before WP 0.2 have none. */
  readonly styleSummary?: StyleSummary;
}

/** The report numbers of a tournament; `pairs` needs only the counts, so merged seed chunks give the same report as one run. */
export function toReport(
  t: Pick<TournamentSummary, 'ranking' | 'matches' | 'styleMatrix'> & { readonly pairs: readonly PairCounts[] },
  params: ReportParams = FULL_PARAMS,
): BalanceReport {
  const winRates = Object.fromEntries(
    [...t.ranking].sort((x, y) => x.race.localeCompare(y.race)).map((r) => [r.race, r.winRate]),
  );
  return {
    params,
    matches: t.matches,
    stalemates: t.pairs.reduce((n, p) => n + p.endReasons.stalemate, 0),
    timeouts: t.pairs.reduce((n, p) => n + p.endReasons.timeout, 0),
    winRates,
    ...(t.styleMatrix ? { styleSummary: t.styleMatrix } : {}),
  };
}

export interface RaceDelta {
  readonly race: string;
  readonly baseline: number;
  readonly current: number;
  readonly delta: number;
  readonly exceeds: boolean;
}

export function compareReports(base: BalanceReport, cur: BalanceReport, tolerance = DEFAULT_TOLERANCE): RaceDelta[] {
  const races = [...new Set([...Object.keys(base.winRates), ...Object.keys(cur.winRates)])].sort();
  return races.map((race) => {
    const b = base.winRates[race];
    const c = cur.winRates[race];
    // A race present on only one side is always a failure.
    const delta = b === undefined || c === undefined ? Number.NaN : Math.round((c - b) * 1000) / 1000;
    return {
      race,
      baseline: b ?? Number.NaN,
      current: c ?? Number.NaN,
      delta,
      exceeds: Number.isNaN(delta) || Math.abs(delta) > tolerance + 1e-9,
    };
  });
}

/** The `--out` report of a compare. */
export function comparisonOf(base: BalanceReport, current: BalanceReport, tolerance: number) {
  const deltas = compareReports(base, current, tolerance);
  return { tolerance, failed: deltas.some((r) => r.exceeds), paramsMatch: JSON.stringify(base.params) === JSON.stringify(current.params), baseline: base, current, deltas };
}

/** The report of a run with nothing to compare with: the win rates, never failed. */
export function reportOnlyOf(current: BalanceReport, tolerance: number) {
  return { tolerance, failed: false, paramsMatch: true, noBaseline: true as const, current, deltas: [] as RaceDelta[] };
}

/**
 * The parsed baseline. undefined only for a 3v3 run whose default baseline file does not exist; a missing `--baseline` file
 * or a missing 1v1 or 2v2 baseline still throws.
 */
export function readBaselineFor(
  values: { readonly baseline?: string | undefined }, params: object, path: string, read: (p: string) => string,
): BalanceReport | undefined {
  try {
    return JSON.parse(read(path)) as BalanceReport;
  } catch (e) {
    const optional = values.baseline === undefined && (params as { readonly teamSize?: number }).teamSize === 3;
    if (optional && (e as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw e;
  }
}

const pct = (x: number): string => (Number.isNaN(x) ? 'n/a' : `${(x * 100).toFixed(1)}%`);

export function formatDeltas(rows: readonly RaceDelta[], tolerance: number): string {
  const lines = rows.map((r) => {
    const d = Number.isNaN(r.delta) ? 'n/a' : `${r.delta >= 0 ? '+' : ''}${(r.delta * 100).toFixed(1)}pp`;
    return `${r.race.padEnd(12)}${pct(r.baseline).padStart(8)}${pct(r.current).padStart(8)}${d.padStart(9)}${r.exceeds ? '  FAIL' : ''}`;
  });
  const head = `${'race'.padEnd(12)}${'base'.padStart(8)}${'now'.padStart(8)}${'delta'.padStart(9)}  (tolerance ${(tolerance * 100).toFixed(1)}pp)`;
  return [head, ...lines].join('\n');
}

/** The per-hero table of a run without a baseline. */
export function formatWinRates(winRates: Readonly<Record<string, number>>): string {
  const rows = Object.keys(winRates).sort().map((race) => `${race.padEnd(12)}${pct(winRates[race] ?? Number.NaN).padStart(8)}`);
  return [`${'race'.padEnd(12)}${'now'.padStart(8)}  (no baseline: nothing compared)`, ...rows].join('\n');
}

/** `--tolerance` value: a plain decimal (no empty, hex, exponent or sign); undefined gives the default. */
export function parseTolerance(raw: string | undefined): number {
  if (raw === undefined) return DEFAULT_TOLERANCE;
  if (!/^\d+(\.\d+)?$/.test(raw)) throw new Error(`--tolerance must be a non-negative number, got "${raw}"`);
  return Number(raw);
}

/** `--seeds-2v2` value: a positive integer; undefined keeps the fixed ARCADE_2V2_PARAMS seeds. */
export function parseSeeds2v2(raw: string | undefined): number {
  return parseTeamSeeds(raw, '--seeds-2v2', ARCADE_2V2_PARAMS.seeds);
}

/** `--seeds-3v3` value, as `--seeds-2v2`; undefined keeps the fixed ARCADE_3V3_PARAMS seeds. */
export function parseSeeds3v3(raw: string | undefined): number {
  return parseTeamSeeds(raw, '--seeds-3v3', ARCADE_3V3_PARAMS.seeds);
}

function parseTeamSeeds(raw: string | undefined, flag: string, fallback: number): number {
  if (raw === undefined) return fallback;
  if (!/^[1-9]\d*$/.test(raw)) throw new Error(`${flag} must be a positive integer, got "${raw}"`);
  return Number(raw);
}

/** `--seed` value: a non-negative integer base for the report-only seed sweep; undefined keeps the recorded base (`FULL_PARAMS.seed`). */
export function parseSeedBase(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  if (!/^\d{1,9}$/.test(raw)) throw new Error(`--seed must be a non-negative integer (up to 9 digits), got "${raw}"`);
  return Number(raw);
}

/** The params with another seed base; the very same object when there is none, so default runs and recorded baselines stay byte-identical. */
export function withSeedBase<P extends BalanceParams>(params: P, seed: number | undefined): P {
  return seed === undefined ? params : { ...params, seed };
}

/** `--seeds` value: a positive integer seed count for report-only runs; undefined keeps the params' own seeds. */
export function parseSeeds(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  if (!/^[1-9]\d{0,5}$/.test(raw)) throw new Error(`--seeds must be a positive integer, got "${raw}"`);
  return Number(raw);
}

/** The params with another seed count (recorded in the report params); the very same object when there is none. */
export function withSeeds<P extends BalanceParams>(params: P, seeds: number | undefined): P {
  return seeds === undefined ? params : ({ ...params, seeds } as P);
}

/** Keys whose values differ between two parameter sets (empty when they match). */
export function paramDiffKeys(a: object, b: object): string[] {
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k])).sort();
}

/** One-line refusal when the baseline and the current run use another seed count or seed base; undefined when they match or the baseline records no seeds. */
export function seedMismatchMessage(base: object | undefined, cur: object): string | undefined {
  const b = (base ?? {}) as { seeds?: number; seed?: number };
  const c = cur as { seeds?: number; seed?: number };
  if (b.seeds === undefined && b.seed === undefined) return undefined;
  if (b.seeds === c.seeds && b.seed === c.seed) return undefined;
  return `balance:compare refuses unequal seeds: baseline seeds=${String(b.seeds)} seed base=${String(b.seed)}, current seeds=${String(c.seeds)} seed base=${String(c.seed)}; rerun the baseline arm with the same seeds, or pass --allow-seed-mismatch`;
}

/** Where `--record` writes: the `--out` path when given, else the baseline path (never the baseline when `--out` is set). */
export function recordTargetPath(out: string | undefined, baselinePath: string): string {
  return out ?? baselinePath;
}

const BALANCE_OPTIONS = {
  record: { type: 'boolean' }, out: { type: 'string' }, baseline: { type: 'string' }, tolerance: { type: 'string' },
  ruleset: { type: 'string' }, seeds: { type: 'string' }, 'ai-level': { type: 'string' }, 'team-size': { type: 'string' }, 'seeds-2v2': { type: 'string' }, 'seeds-3v3': { type: 'string' }, roster: { type: 'string' }, seed: { type: 'string' }, 'allow-seed-mismatch': { type: 'boolean' },
  'seed-range': { type: 'string' }, 'counts-out': { type: 'string' }, heroes: { type: 'string', multiple: true },
} as const;

/** The parsed flags (throws on an unknown one). */
export function parseBalanceArgs(argv: readonly string[]) {
  return parseArgs({ args: [...argv], options: BALANCE_OPTIONS }).values;
}

/** What a run with these flags plays and compares against (throws on a refused combination). */
export function selectRun(values: ReturnType<typeof parseBalanceArgs>): { params: BalanceParams; races: readonly string[]; baselinePath: string; heroes?: readonly string[] } {
  if (values.ruleset !== undefined && values.ruleset !== 'classic' && values.ruleset !== 'arcade') {
    throw new Error(`--ruleset must be classic|arcade, got "${values.ruleset}"`);
  }
  const arcade = values.ruleset === 'arcade';
  const teamSize = values['team-size'] ?? '1';
  if (teamSize !== '1' && teamSize !== '2' && teamSize !== '3') throw new Error('--team-size must be 1, 2 or 3');
  if (teamSize !== '1' && !arcade) throw new Error(`--team-size ${teamSize} needs --ruleset arcade`);
  // `released` is sim:match's name for the Arcade default set; only 3v3 takes it, as its numbers are compared with sim:match.
  const released = values.roster === 'released' && teamSize === '3';
  if (values.roster !== undefined && values.roster !== 'default' && values.roster !== 'full' && !released) {
    throw new Error(`--roster must be default|full, got "${values.roster}"`);
  }
  const full = values.roster === 'full';
  if (full && (!arcade || teamSize !== '1')) throw new Error('--roster full needs --ruleset arcade and team size 1');
  if (values['ai-level'] !== undefined && values['ai-level'] !== 'normal' && values['ai-level'] !== 'hard') {
    throw new Error(`--ai-level must be normal|hard, got "${values['ai-level']}"`);
  }
  const hard = values['ai-level'] === 'hard';
  if (hard && !full) throw new Error('--ai-level hard needs --ruleset arcade --roster full');
  const tag = arcade && teamSize === '2';
  const seeds2v2 = parseSeeds2v2(values['seeds-2v2']);
  if (values['seeds-2v2'] !== undefined && !tag) throw new Error('--seeds-2v2 needs --ruleset arcade --team-size 2');
  const trio = arcade && teamSize === '3';
  const seeds3v3 = parseSeeds3v3(values['seeds-3v3']);
  if (values['seeds-3v3'] !== undefined && !trio) throw new Error('--seeds-3v3 needs --ruleset arcade --team-size 3');
  const seedBase = parseSeedBase(values.seed);
  if (seedBase !== undefined && values.record === true) throw new Error('--seed is report-only: balance:record refuses it (a baseline is recorded with the default seed base)');
  const seedCount = parseSeeds(values.seeds);
  if (seedCount !== undefined && values.record === true) throw new Error('--seeds is report-only: balance:record refuses it (a baseline is recorded with the default seed count)');
  if (seedCount !== undefined && values['seeds-2v2'] !== undefined) throw new Error('--seeds and --seeds-2v2 are exclusive');
  if (seedCount !== undefined && values['seeds-3v3'] !== undefined) throw new Error('--seeds and --seeds-3v3 are exclusive');
  const params = withSeeds(withSeedBase(hard ? ARCADE_HARD_PARAMS : full ? ARCADE_FULL_PARAMS : tag ? { ...ARCADE_2V2_PARAMS, seeds: seeds2v2 } : trio ? { ...ARCADE_3V3_PARAMS, seeds: seeds3v3 } : arcade ? ARCADE_PARAMS : FULL_PARAMS, seedBase), seedCount);
  const baselinePath =
    values.baseline ?? (hard ? ARCADE_HARD_BASELINE_PATH : full ? ARCADE_FULL_BASELINE_PATH : tag ? ARCADE_2V2_BASELINE_PATH : trio ? ARCADE_3V3_BASELINE_PATH : arcade ? ARCADE_BASELINE_PATH : BASELINE_PATH);
  const races = full ? FULL_RACES : arcade ? RELEASED_RACES : RACES;
  if (values.heroes === undefined) return { params, races, baselinePath };
  const refused = (['record', 'seed-range', 'counts-out'] as const).filter((k) => values[k] !== undefined);
  if (refused.length > 0) throw new Error(`--heroes is report-only: it refuses ${refused.map((k) => `--${k}`).join(' and ')}`);
  return { params, races, baselinePath, heroes: parseHeroes(values.heroes, races) };
}

/** `--seed-range FROM:COUNT`: the seed indexes one chunk of a split run plays, inside the run's own seed count. */
export function parseSeedRange(raw: string, seeds: number): { from: number; count: number } {
  const m = /^(\d{1,6}):([1-9]\d{0,5})$/.exec(raw);
  const from = Number(m?.[1]);
  const count = Number(m?.[2]);
  if (!m || from + count > seeds) throw new Error(`--seed-range must be FROM:COUNT inside the ${String(seeds)} seeds of the run, got "${raw}"`);
  return { from, count };
}

/** One chunk's counts file (`--seed-range` with `--counts-out`): `params` are the whole run's, `pairs` the range's. */
export interface ChunkCounts {
  readonly params: ReportParams;
  readonly from: number;
  readonly count: number;
  readonly elapsedSec: number;
  readonly pairs: readonly PairCounts[];
}

/** Plays one seed range and writes its counts; no baseline is read and nothing is compared. */
function runChunk(values: ReturnType<typeof parseBalanceArgs>, params: BalanceParams, races: readonly string[]): number {
  const { 'seed-range': raw, 'counts-out': target } = values;
  if (raw === undefined || target === undefined) throw new Error('--seed-range and --counts-out go together');
  if (values.record === true || values.out !== undefined) throw new Error('--seed-range only counts: it refuses --record and --out');
  const { from, count } = parseSeedRange(raw, params.seeds);
  const started = Date.now();
  const t = runTournament({ ...params, seeds: count, seedFrom: from }, races);
  const pairs = t.pairs.map(({ a, b, matches, winsA, winsB, draws, endReasons }) => ({ a, b, matches, winsA, winsB, draws, endReasons }));
  const chunk: ChunkCounts = { params: withForcedFlags(params), from, count, elapsedSec: (Date.now() - started) / 1000, pairs };
  mkdirSync(dirname(target), { recursive: true });
  writeAtomic(target, `${JSON.stringify(chunk)}\n`);
  console.log(`counted seeds ${String(from)}..${String(from + count - 1)} (${String(t.matches)} matches) in ${chunk.elapsedSec.toFixed(1)} s -> ${target}`);
  return 0;
}

/** The notes of a forced-flag or forced-knob run. */
function warnForced(): void {
  const forced = simFlagOverrideLabel();
  if (forced !== undefined) console.log(forcedFlagsWarning(forced));
  const knobs = aiKnobOverrideLabel();
  if (knobs !== undefined) console.log(`WARN: forced AI knobs (${AI_KNOBS_ENV}=${knobs}); the deltas below are not against the default AI`);
}

/**
 * The `--heroes` run: only their fights, compared (when there is a baseline) on their rows alone. The style summary and
 * the other heroes' rates need the whole round robin, so neither is reported.
 */
function runHeroes(
  values: ReturnType<typeof parseBalanceArgs>, run: ReturnType<typeof selectRun> & { readonly heroes: readonly string[] },
  tolerance: number, read: (p: string) => string, writeOut: (report: object) => void,
): number {
  const { params, races, baselinePath, heroes } = run;
  const base = readBaselineFor(values, params, baselinePath, read);
  const teamSize = 'teamSize' in params ? params.teamSize : 1;
  const fullMatches = scheduledPairings(races, teamSize).length * params.seeds;
  const current = heroesReport(runTournament(params, races, false, heroes), withForcedFlags(params), heroes, fullMatches);
  warnForced();
  console.log(heroesNote(current));
  const comparison = base === undefined ? undefined : comparisonOf({ ...base, winRates: pickHeroes(base.winRates, heroes) }, current, tolerance);
  if (comparison === undefined) {
    console.log(`no baseline at ${baselinePath}`);
    console.log(formatWinRates(current.winRates));
  } else {
    if (!comparison.paramsMatch) {
      console.error(`warning: baseline params differ from current params (keys: ${paramDiffKeys(comparison.baseline.params ?? {}, current.params).join(', ')}); the comparison is not like for like`);
    }
    console.log(formatDeltas(comparison.deltas, tolerance));
  }
  console.log(`stalemates ${String(current.stalemates)}, timeouts ${String(current.timeouts)} (in the fights played)`);
  writeOut(comparison ?? reportOnlyOf(current, tolerance));
  return comparison?.failed === true ? 1 : 0;
}

export function main(argv: readonly string[]): number {
  try {
    const values = parseBalanceArgs(argv);
    const { params, races, baselinePath, heroes } = selectRun(values);
    if (values['seed-range'] !== undefined || values['counts-out'] !== undefined) return runChunk(values, params, races);
    const tolerance = parseTolerance(values.tolerance);
    const read = (p: string): string => readFileSync(p, 'utf8');
    const writeOut = (report: object): void => {
      if (values.out === undefined) return;
      mkdirSync(dirname(values.out), { recursive: true });
      writeAtomic(values.out, `${JSON.stringify(report, null, 2)}\n`);
    };
    if (values.record !== true && values['allow-seed-mismatch'] !== true) {
      const early = readBaselineFor(values, params, baselinePath, read);
      const refusal = seedMismatchMessage(early?.params, withForcedFlags(params));
      if (refusal !== undefined) {
        console.error(refusal);
        return 2;
      }
    }
    if (heroes !== undefined) return runHeroes(values, { params, races, baselinePath, heroes }, tolerance, read, writeOut);
    const current = toReport(runTournament(params, races, true), withForcedFlags(params));
    if (values.record === true) {
      if (process.env[AI_KNOBS_ENV]?.trim()) throw new Error(`balance:record refuses ${AI_KNOBS_ENV}: a baseline is recorded with the default AI only`);
      if (process.env[SIM_FLAGS_ENV]?.trim()) throw new Error(`balance:record refuses ${SIM_FLAGS_ENV}: a baseline is recorded with the default flags only`);
      const target = recordTargetPath(values.out, baselinePath);
      mkdirSync(dirname(target), { recursive: true });
      writeAtomic(target, `${JSON.stringify(current, null, 2)}\n`);
      console.log(`recorded ${target} (${String(current.matches)} matches)`);
      return 0;
    }
    const base = readBaselineFor(values, params, baselinePath, read);
    if (base === undefined) {
      warnForced();
      console.log(`no baseline at ${baselinePath}`);
      console.log(formatWinRates(current.winRates));
      console.log(`stalemates ${String(current.stalemates)}, timeouts ${String(current.timeouts)}`);
      writeOut(reportOnlyOf(current, tolerance));
      return 0;
    }
    const comparison = comparisonOf(base, current, tolerance);
    const { deltas: rows, failed, paramsMatch } = comparison;
    warnForced();
    if (!paramsMatch) {
      console.error(`warning: baseline params differ from current params (keys: ${paramDiffKeys(base.params ?? {}, current.params).join(', ')}); the comparison is not like for like`);
    }
    console.log(formatDeltas(rows, tolerance));
    console.log(
      `stalemates ${String(base.stalemates)} -> ${String(current.stalemates)}, timeouts ${String(base.timeouts)} -> ${String(current.timeouts)}`,
    );
    if (current.styleSummary) {
      console.log(formatStyleDeltas(base.styleSummary, current.styleSummary));
      for (const f of styleGateFindings(current.styleSummary)) console.log(`style finding (report only): ${f}`);
    }
    writeOut(comparison);
    if (failed) {
      const tag = 'teamSize' in params ? ` --ruleset arcade --team-size ${String(params.teamSize)}` : 'ruleset' in params ? ' --ruleset arcade' : '';
      const full = 'roster' in params ? ` --ruleset arcade --roster full${params.aiLevel === 5 ? ' --ai-level hard' : ''}` : '';
      const record = `pnpm balance:record${full || tag}`;
      console.error(`Balance moved beyond tolerance. If intended, run \`${record}\` and say why in the commit.`);
    }
    return failed ? 1 : 0;
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    console.error('usage: pnpm balance:compare [--ruleset classic|arcade] [--team-size 1|2|3] [--seeds-2v2 N] [--seeds-3v3 N] [--roster default|full|released] [--ai-level normal|hard] [--seed BASE] [--seeds N] [--heroes slug[,slug...]] [--out report.json] [--tolerance 0.05] | pnpm balance:record [--ruleset classic|arcade] [--team-size 1|2|3]');
    return 2;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
