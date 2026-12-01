/** Durable PcRun ledger: `<git common dir>/tte-gate/pc-runs.jsonl`. Upsert by runId, newest 500 kept, unseen/ack (Mac-side). */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { PcRun } from './pc-run';

export const LEDGER_MAX = 500;
export const LEDGER_FILE = 'pc-runs.jsonl';

export const ledgerPath = (gitCommonDir: string): string => join(gitCommonDir, 'tte-gate', LEDGER_FILE);

export function readLedger(file: string): PcRun[] {
  if (!existsSync(file)) return [];
  const rows: PcRun[] = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line) as PcRun;
      if (typeof r.runId === 'string') rows.push(r);
    } catch { /* skip a torn line */ }
  }
  return rows;
}

/** Atomic: write a sibling temp file, then rename over the ledger. */
export function writeLedger(file: string, rows: readonly PcRun[]): void {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${String(process.pid)}.tmp`;
  writeFileSync(tmp, rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
  renameSync(tmp, file);
}

/** Insert or replace by runId (keeps an existing seenAt/briefSlug/resolvedBy the new row lacks); keeps the newest LEDGER_MAX. */
export function upsert(file: string, run: PcRun): PcRun[] {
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

export const unseen = (file: string): PcRun[] => readLedger(file).filter((r) => !r.seenAt);

/** Sets seenAt on the named runs that lack it; returns how many changed. */
export function ack(file: string, runIds: readonly string[], at: string): number {
  const rows = readLedger(file);
  let n = 0;
  for (const r of rows) {
    if (runIds.includes(r.runId) && !r.seenAt) {
      r.seenAt = at;
      n++;
    }
  }
  if (n) writeLedger(file, rows);
  return n;
}

/** One line per row for `== pc runs ==`; `(none)` when empty. */
export const unseenText = (rows: readonly PcRun[]): string => rows.length === 0 ? '(none)' : rows.map((r) => `${r.runId}  ${r.kind} ${r.verdict} code ${String(r.code)}  ${r.sha.slice(0, 7)}  ${r.finishedAt}${r.failing.length ? `  ${r.failing.join(', ')}` : ''}${r.logPath ? `  log ${r.logPath}` : ''}`).join('\n');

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
    const rows = unseenAck(file, argv.includes('--ack'), new Date().toISOString());
    if (argv.includes('--ack')) { if (rows.length) process.stdout.write(`${unseenText(rows)}\n`); } else process.stdout.write(`${JSON.stringify(rows)}\n`);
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
