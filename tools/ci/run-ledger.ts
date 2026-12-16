/**
 * Single run ledger core (written via run-ledger-safe, read by pc-greens and nightly-push-source): append-only JSONL at `<git common dir>/tte-gate/runs.jsonl`.
 * One row per event (start | end | note) keyed by runId; `foldRuns` makes one record per run, later rows winning
 * field by field. `gateHistory` / `nightlyHistory` project the folded runs into the shapes of today's
 * pc-gate-history.jsonl and nightly-history.jsonl rows. Mac-only writer (the PC never appends).
 */
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseJsonl, warnTorn } from './jsonl-read';

export interface RunCounts { total: number; passed: number; failed: number; flaky: number; skipped: number; knownRed: number; unrecorded: number }
export interface RunNote { ack?: string; resolvedBy?: string; briefSlug?: string; taken?: string }
export interface RunRow {
  v: 1;
  runId: string;
  event: 'start' | 'end' | 'note';
  kind: 'gate' | 'e2e' | 'precheck' | 'fix' | 'push';
  lane?: 'commit' | 'fast' | 'full' | 'short' | 'cpu-fallback';
  machine: 'pc' | 'mac';
  sha: string;
  tree?: string;
  startedAt: string;
  endedAt?: string;
  verdict?: string;
  code?: number;
  counts?: RunCounts;
  /** At most FAILING_MAX entries. */
  failing?: string[];
  reason?: string;
  /** Relative to the tte-gate dir. */
  logRef?: string;
  ranOn?: string;
  rawId?: string;
  redClass?: string;
  pushed?: boolean;
  blockers?: string[];
  note?: RunNote;
  /** Push slot (23, 02 or 05) of a 'push' row. */
  slot?: '23' | '02' | '05';
}
export type FoldedRun = Omit<RunRow, 'event'> & { events: RunRow['event'][] };

export const RUNS_FILE = 'runs.jsonl';
export const MAX_LINE_BYTES = 4096;
export const FAILING_MAX = 10;
const FAILING_ENTRY_MAX = 200;
const REASON_MAX = 500;

export const runsPath = (dir: string): string => join(dir, RUNS_FILE);

function lastByte(path: string): number {
  const fd = openSync(path, 'r');
  try {
    const b = Buffer.alloc(1);
    readSync(fd, b, 0, 1, statSync(path).size - 1);
    return b[0] ?? 0x0a;
  } finally {
    closeSync(fd);
  }
}

const clip = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const bytes = (s: string): number => Buffer.byteLength(s);

/** The row as one line under MAX_LINE_BYTES: failing and reason are truncated first, then the bulky optional fields dropped. */
export function lineFor(row: RunRow): string {
  const r: RunRow = { ...row };
  if (r.failing) r.failing = r.failing.slice(0, FAILING_MAX).map((f) => clip(f, FAILING_ENTRY_MAX));
  if (r.reason !== undefined) r.reason = clip(r.reason, REASON_MAX);
  let line = JSON.stringify(r);
  for (const drop of ['failing', 'blockers', 'reason'] as const) {
    if (bytes(line) < MAX_LINE_BYTES) break;
    delete r[drop];
    line = JSON.stringify(r);
  }
  if (bytes(line) >= MAX_LINE_BYTES) throw new Error(`run-ledger: row for ${row.runId} exceeds ${String(MAX_LINE_BYTES)} bytes`);
  return line;
}

/** One appendFileSync per row. Refuses off macOS (the ledger has one writer machine); `platform` is injectable for tests. */
export function appendRun(dir: string, row: RunRow, platform: string = process.env['TTE_PLATFORM'] ?? process.platform): void {
  if (platform !== 'darwin') throw new Error(`run-ledger: appends are Mac-only (platform ${platform})`);
  const line = lineFor(row);
  mkdirSync(dir, { recursive: true });
  const p = runsPath(dir);
  // A writer that died mid-row leaves no trailing newline; start a fresh line so this row is not glued onto the partial one.
  const needsNewline = existsSync(p) && statSync(p).size > 0 && lastByte(p) !== 0x0a;
  appendFileSync(p, `${needsNewline ? '\n' : ''}${line}\n`);
}

const isRow = (v: unknown): v is RunRow => {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  return r.v === 1 && typeof r.runId === 'string' && (r.event === 'start' || r.event === 'end' || r.event === 'note') &&
    typeof r.kind === 'string' && typeof r.sha === 'string' && typeof r.startedAt === 'string';
};

function readFileCounted(path: string): { rows: RunRow[]; torn: number } {
  if (!existsSync(path)) return { rows: [], torn: 0 };
  return parseJsonl(readFileSync(path, 'utf8'), (v) => (isRow(v) ? v : undefined));
}

const ARCHIVE_RE = /^runs-(\d{4}-\d{2})\.jsonl$/;

/** Rows oldest first. `months: 2` reads the newest archive plus the current file; default is the current file only. */
export function readRuns(dir: string, opts: { months?: number } = {}): RunRow[] {
  return readRunsCounted(dir, opts).rows;
}

/** As readRuns, plus the count of torn (unparseable) lines across the files read; warns once per file on stderr. */
export function readRunsCounted(dir: string, opts: { months?: number } = {}): { rows: RunRow[]; torn: number } {
  const months = opts.months ?? 1;
  const archives = existsSync(dir) && months > 1
    ? readdirSync(dir).filter((f) => ARCHIVE_RE.test(f)).sort().slice(-(months - 1))
    : [];
  const files = [...archives.map((f) => join(dir, f)), runsPath(dir)];
  const rows: RunRow[] = [];
  let torn = 0;
  for (const f of files) {
    const r = readFileCounted(f);
    warnTorn(f, r.torn);
    rows.push(...r.rows);
    torn += r.torn;
  }
  return { rows, torn };
}

const monthOf = (d: Date): string => d.toISOString().slice(0, 7);

/** Renames runs.jsonl to runs-YYYY-MM.jsonl (the month of its first row, else its mtime) when that month is not `now`'s. Returns the archive name or null. */
export function rotate(dir: string, now: Date): string | null {
  const p = runsPath(dir);
  if (!existsSync(p) || statSync(p).size === 0) return null;
  const first = readFileCounted(p).rows[0];
  const t = first ? new Date(first.startedAt) : statSync(p).mtime;
  const fileMonth = monthOf(Number.isNaN(t.getTime()) ? statSync(p).mtime : t);
  if (fileMonth === monthOf(now)) return null;
  const name = `runs-${fileMonth}.jsonl`;
  const target = join(dir, name);
  if (existsSync(target)) {
    // Never clobber an archive: append this file's lines to it instead.
    appendFileSync(target, readFileSync(p, 'utf8'));
    renameSync(p, `${p}.merged`);
  } else {
    renameSync(p, target);
  }
  return name;
}

/** One record per runId (first-seen order). Later rows win field by field (undefined never erases); notes are merged. */
export function foldRuns(rows: readonly RunRow[]): FoldedRun[] {
  const by = new Map<string, FoldedRun>();
  for (const row of rows) {
    const { event, ...rest } = row;
    const cur = by.get(row.runId);
    if (!cur) {
      by.set(row.runId, { ...rest, events: [event] });
      continue;
    }
    const merged: Record<string, unknown> = { ...cur };
    for (const [k, v] of Object.entries(rest)) if (v !== undefined && k !== 'note') merged[k] = v;
    if (row.note) merged.note = { ...cur.note, ...row.note };
    merged.events = [...cur.events, event];
    by.set(row.runId, merged as unknown as FoldedRun);
  }
  return [...by.values()];
}

const gateState = (v: string | undefined, ended: boolean): string => (!ended ? 'pending' : v === 'ok' ? 'pass' : v === 'red' ? 'red' : 'not-run');

/** Rows shaped like pc-gate-history.jsonl lines (StoredStatus subset). Gate runs only. */
export function gateHistory(runs: readonly FoldedRun[]): Record<string, unknown>[] {
  return runs.filter((r) => r.kind === 'gate').map((r) => ({
    state: gateState(r.verdict, r.endedAt !== undefined),
    sha: r.sha,
    jobId: r.runId,
    rawId: r.rawId ?? null,
    updatedAt: r.endedAt ?? r.startedAt,
    redClass: r.redClass ?? null,
    failing: r.failing ?? [],
    reason: r.reason ?? '',
    logRef: r.logRef ?? null,
  }));
}

/** Rows shaped like nightly-history.jsonl lines (NightlyStatus subset). Full e2e runs only. */
export function nightlyHistory(runs: readonly FoldedRun[]): Record<string, unknown>[] {
  return runs.filter((r) => r.kind === 'e2e' && r.lane === 'full').map((r) => ({
    schema: 1,
    state: gateState(r.verdict, r.endedAt !== undefined),
    sha: r.sha,
    rawId: r.rawId ?? r.runId,
    startedAt: r.startedAt,
    finishedAt: r.endedAt ?? '',
    exit: r.code ?? null,
    ranOn: r.ranOn ?? '',
    reason: r.reason ?? '',
    ...(r.counts ? { counts: r.counts } : {}),
    ...(r.endedAt ? { durationMs: Math.max(0, Date.parse(r.endedAt) - Date.parse(r.startedAt)) } : {}),
  }));
}
