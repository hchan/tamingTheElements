/**
 * Always-5 baseline metrics. `sample` (launchd every 300 s, opt-in) appends one JSON line {t, load1, worktrees, mainRed} to
 * `<git common dir>/tte-gate/always5-metrics.jsonl`; `report` prints median/p95 load1 and red minutes. Writes only under tte-gate/.
 * `pnpm always5:metrics [sample|report]` (default report).
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { join } from 'node:path';
import { parseJsonl } from './jsonl-read';

export const SAMPLE_INTERVAL_SEC = 300;

export interface Sample {
  readonly t: string;
  readonly load1: number;
  /** Hint for live agents: linked git worktrees under .claude/worktrees. */
  readonly worktrees: number;
  /** true = red, false = green (or no summary yet), 'unknown' = summary unreadable. */
  readonly mainRed: boolean | 'unknown';
}

/** Parse JSONL leniently: bad or malformed lines are skipped. */
export function parseSamples(text: string): Sample[] {
  return parseJsonl<Sample>(text, (v) => {
    const o = v as Partial<Sample>;
    if (typeof o.t === 'string' && Number.isFinite(Date.parse(o.t)) && typeof o.load1 === 'number' && Number.isFinite(o.load1)) {
      return { t: o.t, load1: o.load1, worktrees: typeof o.worktrees === 'number' ? o.worktrees : 0, mainRed: o.mainRed === 'unknown' ? 'unknown' : o.mainRed === true };
    }
    return undefined;
  }).rows;
}

/** Nearest-rank percentile (p in 0..100) of a number list; 0 for an empty list. */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))] as number;
}

export interface Report {
  readonly samples: number;
  readonly medianLoad: number;
  readonly p95Load: number;
  readonly redMinutes: number;
  /** Minutes where the gate summary was unreadable: neither red nor green. */
  readonly unknownMinutes: number;
  readonly medianWorktrees: number;
}

/** Each red sample counts one interval of red time (estimate, not a measurement of the exact red span). */
export function buildReport(samples: readonly Sample[], intervalSec: number = SAMPLE_INTERVAL_SEC): Report {
  const loads = samples.map((s) => s.load1);
  return {
    samples: samples.length,
    medianLoad: percentile(loads, 50),
    p95Load: percentile(loads, 95),
    redMinutes: Math.round((samples.filter((s) => s.mainRed === true).length * intervalSec) / 60),
    unknownMinutes: Math.round((samples.filter((s) => s.mainRed === 'unknown').length * intervalSec) / 60),
    medianWorktrees: percentile(samples.map((s) => s.worktrees), 50),
  };
}

export function formatReport(r: Report): string {
  if (r.samples === 0) return 'always5 metrics: no samples yet';
  return `always5 metrics: ${String(r.samples)} samples, load1 median ${r.medianLoad.toFixed(1)} p95 ${r.p95Load.toFixed(1)}, red ${String(r.redMinutes)} min (estimate)${r.unknownMinutes > 0 ? `, main state unknown ${String(r.unknownMinutes)} min` : ''}, worktrees median ${String(r.medianWorktrees)}`;
}

/** One launch measurement the coordinator appends to launch-load.jsonl: load1 just before a builder launch and 2 min after. */
export interface LaunchRow {
  readonly launchAt: string;
  readonly load1Before: number;
  readonly load1After2min: number;
}

/** Minimum launches before a cap change may be justified (idea launch-cap-measure-load-delta). */
export const MIN_LAUNCH_ROWS = 5;

export function parseLaunchRows(text: string): LaunchRow[] {
  return parseJsonl<LaunchRow>(text, (v) => {
    const o = v as Record<string, unknown>;
    if (typeof o.launchAt === 'string' && typeof o.load1Before === 'number' && typeof o.load1After2min === 'number') {
      return { launchAt: o.launchAt, load1Before: o.load1Before, load1After2min: o.load1After2min };
    }
    return undefined;
  }).rows;
}

/** Per-launch load1 deltas (measurement). `enough` is false below MIN_LAUNCH_ROWS: do not change the cap yet. */
export function summarizeLaunchDeltas(rows: readonly LaunchRow[]): { n: number; medianDelta: number; maxDelta: number; enough: boolean } {
  const d = rows.map((r) => r.load1After2min - r.load1Before);
  return { n: d.length, medianDelta: percentile(d, 50), maxDelta: d.length ? Math.max(...d) : 0, enough: d.length >= MIN_LAUNCH_ROWS };
}

function git(cwd: string, args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : '';
}

/**
 * Main state from the latest gate:commit summary. A missing file is green (no gate has run, nothing known red). A corrupt
 * file or a summary without a boolean `pass` is 'unknown' (stderr names the path): never counted as green.
 */
export function readMainRed(dir: string): boolean | 'unknown' {
  const f = join(dir, 'gate-summary.json');
  if (!existsSync(f)) return false;
  try {
    const pass = (JSON.parse(readFileSync(f, 'utf8')) as { pass?: unknown } | null)?.pass;
    if (typeof pass === 'boolean') return !pass;
  } catch {
    /* fall through */
  }
  process.stderr.write(`always5 metrics: ${f} is unreadable, main state unknown\n`);
  return 'unknown';
}

const USAGE = 'usage: always5-metrics.ts [sample|launch]  (no argument prints the report; --help shows this)\n';

export function main(argv: readonly string[], cwd: string = process.cwd()): number {
  if (argv[0] === '--help' || argv[0] === '-h') {
    process.stdout.write(USAGE);
    return 0;
  }
  if (argv[0] !== undefined && argv[0] !== 'sample' && argv[0] !== 'launch') {
    process.stderr.write(`unknown subcommand: ${argv[0]}\n${USAGE}`);
    return 2;
  }
  const common = git(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (!common) {
    process.stderr.write('not in a git repository\n');
    return 2;
  }
  const dir = join(common, 'tte-gate');
  const file = join(dir, 'always5-metrics.jsonl');
  if (argv[0] === 'sample') {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const worktrees = git(cwd, ['worktree', 'list', '--porcelain']).split('\n').filter((l) => l.startsWith('worktree ') && l.includes('/.claude/worktrees/')).length;
    const s: Sample = { t: new Date().toISOString(), load1: Math.round((loadavg()[0] ?? 0) * 100) / 100, worktrees, mainRed: readMainRed(dir) };
    appendFileSync(file, `${JSON.stringify(s)}\n`);
    return 0;
  }
  if (argv[0] === 'launch') {
    const lf = join(dir, 'launch-load.jsonl');
    const sum = summarizeLaunchDeltas(parseLaunchRows(existsSync(lf) ? readFileSync(lf, 'utf8') : ''));
    process.stdout.write(`launch load delta (measurement): n ${String(sum.n)}, median ${sum.medianDelta.toFixed(1)}, max ${sum.maxDelta.toFixed(1)}, ${sum.enough ? 'enough rows' : `need ${String(MIN_LAUNCH_ROWS)}+ rows, keep the cap`}\n`);
    return 0;
  }
  process.stdout.write(`${formatReport(buildReport(parseSamples(existsSync(file) ? readFileSync(file, 'utf8') : '')))}\n`);
  return 0;
}

if (process.argv[1]?.endsWith('always5-metrics.ts')) process.exit(main(process.argv.slice(2)));
