/** `pnpm detect:tick`: collect a snapshot, run detect-logic, write RED keys to the inbox, close cleared keys. Exit 0 whenever it ran. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import config from './detect.json';
import { BEAT_CORRUPT, readBeat } from './beats';
import { detect, type Beat, type GateEvent, type Snapshot, type Span } from './detect-logic';
import { ledgerPath, readLedger } from './pc-run-ledger';
import { closeKeys, inboxPath, openKey, openKeys } from './red-inbox';
import { rejectArgs } from '../assets/bake-rig-args';

export const INTERVAL_S = 300;
/** A gap between this detector's own runs longer than twice the interval counts as asleep. */
export const ASLEEP_GAP_MS = 2 * INTERVAL_S * 1000;
const RUNS_KEEP = 1200;

type StatusName = 'nightly-status.json' | 'nightly-fix-status.json';

export interface Deps {
  now(): Date;
  tzOffsetMin(): number;
  launchctlLabels(): string[] | null;
  /** null = never ran, 'corrupt' = beat file exists but is unreadable. */
  beat(label: string): { at: string; exit: number } | null | typeof BEAT_CORRUPT;
  /** Run timestamps (ISO, oldest first), or null when the store is unreadable; [] when it does not exist yet. */
  readRuns(): string[] | null;
  writeRuns(runs: string[]): void;
  ledger(): { sha: string; kind: string; verdict: string; finishedAt: string }[] | null;
  commits(): { sha: string; at: string }[] | null;
  /** undefined = unreadable, null = no such file. */
  readStatus(name: StatusName): Record<string, unknown> | null | undefined;
  origin(): { sha: string; at: string } | null;
  localAhead(): number | null;
}

/** Spans of awake time: consecutive runs closer than the asleep gap are joined. */
export function awakeSpans(runs: readonly string[]): Span[] {
  const spans: Span[] = [];
  let start: string | undefined;
  let prev: string | undefined;
  for (const r of runs) {
    if (start === undefined || prev === undefined) { start = r; prev = r; continue; }
    if (Date.parse(r) - Date.parse(prev) > ASLEEP_GAP_MS) { spans.push([start, prev]); start = r; }
    prev = r;
  }
  if (start !== undefined && prev !== undefined) spans.push([start, prev]);
  return spans;
}

const beatOrNull = (b: ReturnType<Deps['beat']>): Exclude<ReturnType<Deps['beat']>, typeof BEAT_CORRUPT> => (b === BEAT_CORRUPT ? null : b);

export function snapshot(d: Deps): Snapshot {
  const iso = d.now().toISOString();
  const prior = d.readRuns();
  const runs = prior ? [...prior, iso].slice(-RUNS_KEEP) : null;
  if (runs) d.writeRuns(runs);
  const nightly = d.readStatus('nightly-status.json');
  const fix = d.readStatus('nightly-fix-status.json');
  const ledger = d.ledger();
  const labels = d.launchctlLabels();
  const snap: Snapshot = { now: { iso, tzOffsetMin: d.tzOffsetMin() } };
  if (labels) snap.loaded = labels;
  snap.beats = Object.fromEntries(Object.keys(config.jobs).map((l): [string, Beat | null] => [l, beatOrNull(d.beat(l))]));
  if (runs) snap.awake = awakeSpans(runs);
  if (ledger) {
    snap.gates = ledger
      .filter((r) => r.kind === 'gate' || r.kind === 'gate-fast')
      .map((r): GateEvent => ({ sha: r.sha, at: r.finishedAt, verdict: r.verdict === 'ok' ? 'pass' : r.verdict }));
  }
  const commits = d.commits();
  if (commits) snap.commits = commits;
  if (nightly === null) snap.nightly = null;
  else if (nightly) snap.nightly = { state: String(nightly.state ?? ''), at: String(nightly.finishedAt ?? '') };
  const origin = d.origin();
  if (origin) snap.origin = origin;
  const ahead = d.localAhead();
  if (ahead !== null) snap.localAhead = ahead;
  if (fix === null) snap.fixloop = null;
  else if (fix) snap.fixloop = { at: String(fix.finishedAt ?? '') };
  return snap;
}

export interface TickResult { red: string[]; opened: string[]; closed: string[] }

export function tick(d: Deps, inbox: string): TickResult {
  const now = d.now().toISOString();
  const corrupt = Object.keys(config.jobs).filter((l) => d.beat(l) === BEAT_CORRUPT);
  const red = [
    ...detect(snapshot(d)).filter((k) => !corrupt.some((l) => k === `job-stale:${l}`)),
    ...corrupt.map((l) => `input-missing:beat:${l}`),
  ];
  const opened = red.filter((k) => openKey(inbox, k, now, 'detect-tick'));
  const closed = closeKeys(inbox, openKeys(inbox).map((r) => r.key).filter((k) => !red.includes(k)), now, 'detect-tick');
  return { red, opened, closed };
}

export const LOG_KEYS_MAX = 10;

/** The one line per tick in the launchd log: total counts, then at most LOG_KEYS_MAX keys. */
export function logLine(r: TickResult): string {
  const more = r.red.length - LOG_KEYS_MAX;
  const keys = r.red.length ? `: ${r.red.slice(0, LOG_KEYS_MAX).join(', ')}${more > 0 ? ` and ${String(more)} more` : ''}` : '';
  return `detect-tick: ${String(r.red.length)} red, ${String(r.opened.length)} opened, ${String(r.closed.length)} closed${keys}`;
}

const git = (args: string[], cwd: string): string | null => {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; }
};

export function realDeps(cwd: string = process.cwd()): Deps {
  const common = git(['rev-parse', '--path-format=absolute', '--git-common-dir'], cwd) ?? join(cwd, '.git');
  const dir = join(common, 'tte-gate');
  const runsFile = join(dir, 'detect-runs.json');
  return {
    now: () => new Date(),
    tzOffsetMin: () => -new Date().getTimezoneOffset(),
    launchctlLabels() {
      try {
        const out = execFileSync('launchctl', ['list'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
        return out.split('\n').slice(1).map((l) => l.split('\t')[2]?.trim() ?? '').filter(Boolean);
      } catch { return null; }
    },
    beat(label) {
      const b = readBeat(label, cwd);
      if (b === BEAT_CORRUPT) return BEAT_CORRUPT;
      if (!b) return null;
      return { at: b.endedAt ?? b.startedAt, exit: b.exit ?? 0 };
    },
    readRuns() {
      if (!existsSync(runsFile)) return [];
      try {
        const j = JSON.parse(readFileSync(runsFile, 'utf8')) as { runs?: unknown };
        return Array.isArray(j.runs) ? j.runs.filter((x): x is string => typeof x === 'string') : null;
      } catch { return null; }
    },
    writeRuns(runs) {
      mkdirSync(dirname(runsFile), { recursive: true, mode: 0o700 });
      const tmp = `${runsFile}.tmp.${process.pid}`;
      writeFileSync(tmp, `${JSON.stringify({ runs })}\n`);
      renameSync(tmp, runsFile);
    },
    ledger() {
      try { return readLedger(ledgerPath(common)).map((r) => ({ sha: r.sha, kind: r.kind, verdict: r.verdict, finishedAt: r.finishedAt })); } catch { return null; }
    },
    commits() {
      const out = git(['log', 'main', '--first-parent', '--reverse', '--since=3.days', '--format=%H %cI'], cwd);
      if (out === null) return null;
      return out.split('\n').filter(Boolean).map((l) => { const [sha = '', at = ''] = l.split(' '); return { sha, at }; });
    },
    readStatus(name) {
      const f = join(dir, name);
      if (!existsSync(f)) return null;
      try { return JSON.parse(readFileSync(f, 'utf8')) as Record<string, unknown>; } catch { return undefined; }
    },
    origin() {
      const sha = git(['rev-parse', '--verify', '-q', 'refs/remotes/origin/main'], cwd);
      const at = git(['log', '-1', '--format=%cI', 'refs/remotes/origin/main'], cwd);
      return sha && at ? { sha, at } : null;
    },
    localAhead() {
      const n = git(['rev-list', '--count', 'refs/remotes/origin/main..main'], cwd);
      return n === null ? null : Number(n);
    },
  };
}

if (process.argv[1]?.endsWith('detect-tick.ts')) {
  rejectArgs(process.argv.slice(2), 'pnpm detect:tick');
  console.log(logLine(tick(realDeps(), inboxPath())));
}
