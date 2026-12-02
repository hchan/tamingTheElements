/** Durable PcRun ledger: `<git common dir>/tte-gate/pc-runs.jsonl`. Upsert by runId, newest 500 kept, unseen/ack (Mac-side). */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { appendRunSafe } from './run-ledger-safe';
import { acquireLease, releaseLease } from './lease';
import { macRun, type PcRun } from './pc-run';
import { readRuns, type RunNote, type RunRow } from './run-ledger';

export const LEDGER_MAX = 500;
export const LEDGER_FILE = 'pc-runs.jsonl';

/** Ledger lease: held for one read-modify-write only, so the hard cap is short; a dead holder is reclaimed at once. */
export const LEDGER_LEASE = 'pc-run-ledger';
export const LEDGER_LEASE_TTL_MS = 30_000;
export const LEDGER_WAIT_MS = 10_000;

/** Runs fn under the ledger lease (waits up to waitMs, synchronously; throws when it stays held). Released in finally. */
export function withLedgerLease<T>(file: string, fn: () => T, waitMs: number = LEDGER_WAIT_MS): T {
  const dir = join(dirname(file), 'locks');
  const end = Date.now() + waitMs;
  for (;;) {
    const held = acquireLease(dir, LEDGER_LEASE, { ttlHard: LEDGER_LEASE_TTL_MS, heartbeatMs: LEDGER_LEASE_TTL_MS / 3 });
    if (held) {
      try { return fn(); } finally { releaseLease(held.lease); }
    }
    if (Date.now() >= end) throw new Error(`pc-run-ledger: lease held by another process for over ${String(waitMs)} ms`);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
  }
}

/** Fields the PcRun lacks but the single run ledger carries. */
export interface MirrorExtra { rawId?: string; redClass?: string; startedAt?: string; note?: RunNote; /** The caller writes the end row itself (richer fields); upsert must not append a second one. */ noMirror?: boolean }
const RUN_KIND: Record<PcRun['kind'], Pick<RunRow, 'kind' | 'lane'>> = {
  gate: { kind: 'gate', lane: 'commit' },
  'gate-fast': { kind: 'gate', lane: 'fast' },
  'e2e-nightly': { kind: 'e2e', lane: 'full' },
  'e2e-short': { kind: 'e2e', lane: 'short' },
};

/** The single-run-ledger row for a PcRun. */
export function runRowFor(run: PcRun, event: RunRow['event'], extra: MirrorExtra = {}): RunRow {
  return {
    v: 1, runId: run.runId, event, ...RUN_KIND[run.kind], machine: run.machine, sha: run.sha,
    startedAt: extra.startedAt ?? run.finishedAt,
    ...(event === 'end' ? { endedAt: run.finishedAt, verdict: run.verdict, code: run.code, failing: run.failing.slice(0, 10) } : {}),
    ...(event === 'end' && run.stage ? { reason: run.stage } : {}),
    ...(run.logPath ? { logRef: run.logPath } : {}),
    ...(extra.rawId ? { rawId: extra.rawId } : {}),
    ...(extra.note ? { note: extra.note } : {}),
    ...(extra.redClass ? { redClass: extra.redClass } : {}),
  };
}

/** Mirrors one PcRun with its event; the row reuses the startedAt of an earlier start row for the same runId. */
export function mirrorRun(file: string, run: PcRun, event: RunRow['event'], extra: MirrorExtra = {}): void {
  try {
    const started = extra.startedAt ?? readRuns(dirname(file)).find((r) => r.runId === run.runId && r.event === 'start')?.startedAt;
    appendRunSafe(dirname(file), runRowFor(run, event, { ...extra, ...(started ? { startedAt: started } : {}) }));
  } catch { /* advisory */ }
}

export const ledgerPath = (gitCommonDir: string): string => join(gitCommonDir, 'tte-gate', LEDGER_FILE);

/** Rows plus the 1-based numbers of lines dropped as torn (unparsable, or no string runId). */
export function readLedgerDetailed(file: string): { rows: PcRun[]; torn: number[] } {
  const rows: PcRun[] = [];
  const torn: number[] = [];
  if (!existsSync(file)) return { rows, torn };
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    if (!line.trim()) return;
    try {
      const r = JSON.parse(line) as PcRun;
      if (typeof r.runId === 'string') rows.push(r); else torn.push(i + 1);
    } catch { torn.push(i + 1); }
  });
  return { rows, torn };
}

/** One row naming the dropped lines; empty string when none. */
export const tornText = (file: string, torn: readonly number[]): string => torn.length === 0 ? '' : `WARN ledger: ${String(torn.length)} unparsable ledger line(s) in ${file}: line ${torn.join(', line ')}`;

export function readLedger(file: string): PcRun[] {
  const { rows, torn } = readLedgerDetailed(file);
  if (torn.length) process.stderr.write(`${tornText(file, torn)}\n`);
  return rows;
}

/** Raw text of every torn (unparsable, or no string runId) line, in file order. */
function tornLines(file: string): string[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').filter((line) => {
    if (!line.trim()) return false;
    try { return typeof (JSON.parse(line) as PcRun).runId !== 'string'; } catch { return true; }
  });
}

/**
 * Atomic: write a sibling temp file, then rename over the ledger. Torn lines of the file being replaced are kept verbatim,
 * appended after the parsed rows (their original position is not preserved), so the evidence stays visible on the next read.
 */
export function writeLedger(file: string, rows: readonly PcRun[]): void {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${String(process.pid)}.tmp`;
  const lines = [...rows.map((r) => JSON.stringify(r)), ...tornLines(file)];
  writeFileSync(tmp, lines.join('\n') + (lines.length ? '\n' : ''));
  renameSync(tmp, file);
}

/** Insert or replace by runId (keeps an existing seenAt/briefSlug/resolvedBy the new row lacks); keeps the newest LEDGER_MAX. */
export function upsert(file: string, run: PcRun, waitMs?: number, extra: MirrorExtra = {}): PcRun[] {
  const kept = withLedgerLease(file, () => upsertLocked(file, run), waitMs);
  if (!extra.noMirror) mirrorRun(file, run, 'end', extra);
  return kept;
}

function upsertLocked(file: string, run: PcRun): PcRun[] {
  const rows = readLedger(file);
  const i = rows.findIndex((r) => r.runId === run.runId);
  if (i >= 0) {
    const old = rows[i] as PcRun;
    rows[i] = {
      ...run,
      ...(old.seenAt && !run.seenAt ? { seenAt: old.seenAt } : {}),
      ...(old.briefSlug && !run.briefSlug ? { briefSlug: old.briefSlug } : {}),
      ...(old.resolvedBy && !run.resolvedBy ? { resolvedBy: old.resolvedBy } : {}),
    };
  } else rows.push(run);
  const kept = rows.length > LEDGER_MAX ? rows.slice(rows.length - LEDGER_MAX) : rows;
  writeLedger(file, kept);
  return kept;
}

/** Appends one Mac gate row for the repo at cwd; the ledger is advisory, so a failure returns null after one stderr WARN line. Fallback rows are never green ('not-run'). */
export function recordMacRun(cwd: string, i: { kind: 'gate' | 'gate-fast'; verdict: 'ok' | 'red' | 'not-run'; code: number; sha?: string; now?: Date; stage?: string }): PcRun | null {
  try {
    const git = (a: string[]): string => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const run = macRun({ kind: i.kind, sha: i.sha ?? git(['rev-parse', 'HEAD']), verdict: i.verdict, code: i.code, finishedAt: (i.now ?? new Date()).toISOString(), ...(i.stage ? { stage: i.stage } : {}) });
    upsert(ledgerPath(git(['rev-parse', '--path-format=absolute', '--git-common-dir'])), run);
    return run;
  } catch (e) {
    process.stderr.write(`WARN pc-run-ledger: Mac run not recorded: ${e instanceof Error ? e.message : String(e)}\n`);
    return null;
  }
}

export const unseen = (file: string): PcRun[] => readLedger(file).filter((r) => !r.seenAt);

/** Sets seenAt on the named runs that lack it; returns how many changed. */
export function ack(file: string, runIds: readonly string[], at: string, waitMs?: number): number {
  const acked: PcRun[] = [];
  const n = withLedgerLease(file, () => ackLocked(file, runIds, at, acked), waitMs);
  for (const r of acked) mirrorRun(file, r, 'note', { note: { ack: at } });
  return n;
}

function ackLocked(file: string, runIds: readonly string[], at: string, acked: PcRun[]): number {
  const rows = readLedger(file);
  let n = 0;
  for (const r of rows) {
    if (runIds.includes(r.runId) && !r.seenAt) {
      r.seenAt = at;
      acked.push(r);
      n++;
    }
  }
  if (n) writeLedger(file, rows);
  return n;
}

/** One line per row for `== pc runs ==`; `(none)` when empty. */
export const unseenText = (rows: readonly PcRun[]): string => rows.length === 0 ? '(none)' : rows.map((r) => `${r.runId}  ${r.kind}${r.tier && r.tier !== 'full' ? ` (${r.tier})` : ''} ${r.verdict} code ${String(r.code)}  ${r.sha.slice(0, 7)}  ${r.finishedAt}${r.failing.length ? `  ${r.failing.join(', ')}` : ''}${r.logPath ? `  log ${r.logPath}` : ''}`).join('\n');

/** Unseen rows, then (with ack) marks exactly those seen. Returns the rows printed. */
export function unseenAck(file: string, doAck: boolean, at: string): PcRun[] {
  const rows = unseen(file);
  if (doAck && rows.length) ack(file, rows.map((r) => r.runId), at);
  return rows;
}

export function main(argv: readonly string[], cwd: string = process.cwd()): number {
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd, encoding: 'utf8' }).trim();
  const file = ledgerPath(common);
  if (argv[0] === 'unseen') {
    const torn = tornText(file, readLedgerDetailed(file).torn);
    const rows = unseenAck(file, argv.includes('--ack'), new Date().toISOString());
    if (argv.includes('--ack')) { if (rows.length || torn) process.stdout.write(`${[rows.length ? unseenText(rows) : '', torn].filter(Boolean).join('\n')}\n`); } else process.stdout.write(`${JSON.stringify(rows)}\n`);
    return 0;
  }
  if (argv[0] === 'ack' && argv.length > 1) {
    process.stdout.write(`${String(ack(file, argv.slice(1), new Date().toISOString()))}\n`);
    return 0;
  }
  process.stderr.write('usage: pc-run-ledger.ts unseen [--ack] | ack <runId...>\n');
  return 2;
}

if (process.argv[1]?.endsWith('pc-run-ledger.ts')) process.exit(main(process.argv.slice(2)));
