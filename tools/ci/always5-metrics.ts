/**
 * Always-5 baseline metrics. `sample` (launchd every 300 s, opt-in) appends one JSON line {t, load1, worktrees, mainRed} to
 * `<git common dir>/tte-gate/always5-metrics.jsonl`; `report` prints median/p95 load1 and red minutes. Writes only under tte-gate/.
 * `pnpm always5:metrics [sample|report]` (default report).
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { join } from 'node:path';

export const SAMPLE_INTERVAL_SEC = 300;

export interface Sample {
  readonly t: string;
  readonly load1: number;
  /** Hint for live agents: linked git worktrees under .claude/worktrees. */
  readonly worktrees: number;
  readonly mainRed: boolean;
}

/** Parse JSONL leniently: bad or malformed lines are skipped. */
export function parseSamples(text: string): Sample[] {
  const out: Sample[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      const o = JSON.parse(line) as Partial<Sample>;
      if (typeof o.t === 'string' && Number.isFinite(Date.parse(o.t)) && typeof o.load1 === 'number' && Number.isFinite(o.load1)) {
        out.push({ t: o.t, load1: o.load1, worktrees: typeof o.worktrees === 'number' ? o.worktrees : 0, mainRed: o.mainRed === true });
      }
    } catch {
      /* skip */
    }
  }
  return out;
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
  readonly medianWorktrees: number;
}

/** Each red sample counts one interval of red time (estimate, not a measurement of the exact red span). */
export function buildReport(samples: readonly Sample[], intervalSec: number = SAMPLE_INTERVAL_SEC): Report {
  const loads = samples.map((s) => s.load1);
  return {
    samples: samples.length,
    medianLoad: percentile(loads, 50),
    p95Load: percentile(loads, 95),
    redMinutes: Math.round((samples.filter((s) => s.mainRed).length * intervalSec) / 60),
    medianWorktrees: percentile(samples.map((s) => s.worktrees), 50),
  };
}

export function formatReport(r: Report): string {
  if (r.samples === 0) return 'always5 metrics: no samples yet';
  return `always5 metrics: ${String(r.samples)} samples, load1 median ${r.medianLoad.toFixed(1)} p95 ${r.p95Load.toFixed(1)}, red ${String(r.redMinutes)} min (estimate), worktrees median ${String(r.medianWorktrees)}`;
}

function git(cwd: string, args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : '';
}

/** Main is red when the latest gate:commit summary exists and failed. */
function readMainRed(dir: string): boolean {
  const f = join(dir, 'gate-summary.json');
  if (!existsSync(f)) return false;
  try {
    return (JSON.parse(readFileSync(f, 'utf8')) as { pass?: unknown }).pass === false;
  } catch {
    return false;
  }
}

export function main(argv: readonly string[], cwd: string = process.cwd()): number {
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
  process.stdout.write(`${formatReport(buildReport(parseSamples(existsSync(file) ? readFileSync(file, 'utf8') : '')))}\n`);
  return 0;
}

if (process.argv[1]?.endsWith('always5-metrics.ts')) process.exit(main(process.argv.slice(2)));
