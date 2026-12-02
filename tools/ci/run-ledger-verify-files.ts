/**
 * Extra parity checks for runs:verify: the ledger projections against the old source-of-truth files
 * (pc-gate-history.jsonl, nightly-push-status.json, nightly-fix-status.json). Read-only.
 * One mismatch line each: `<file>: <field> ledger=<x> file=<y>`. A missing old file is a skip line.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gateHistory, type FoldedRun } from './run-ledger';

export interface FileCheck { mismatches: string[]; skips: string[] }

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const line = (file: string, field: string, ledger: unknown, old: unknown): string => `${file}: ${field} ledger=${String(ledger)} file=${String(old)}`;

function readObj(path: string): Record<string, unknown> | undefined {
  try {
    const v: unknown = JSON.parse(readFileSync(path, 'utf8'));
    return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : undefined;
  } catch { return undefined; }
}

/** Object rows of a jsonl file plus the count of non-blank lines that are not valid JSON (torn). */
export function readJsonl(path: string): { rows: Record<string, unknown>[]; torn: number } {
  const rows: Record<string, unknown>[] = [];
  let torn = 0;
  for (const l of readFileSync(path, 'utf8').split('\n')) {
    if (!l.trim()) continue;
    try {
      const v: unknown = JSON.parse(l);
      if (typeof v === 'object' && v !== null) rows.push(v as Record<string, unknown>);
    } catch { torn++; }
  }
  return { rows, torn };
}

/** The skip line for a source with torn lines, or undefined when it has none. */
export const tornLine = (file: string, n: number): string | undefined => (n > 0 ? `${file}: ${String(n)} torn line(s)` : undefined);

function checkGateHistory(dir: string, runs: readonly FoldedRun[], from: string, r: FileCheck): void {
  const file = 'pc-gate-history.jsonl';
  const path = join(dir, file);
  if (!existsSync(path)) { r.skips.push(`${file}: missing, skipped`); return; }
  const proj = new Map(gateHistory(runs).map((p) => [str(p.jobId), p]));
  const { rows, torn } = readJsonl(path);
  const t = tornLine(file, torn);
  if (t) r.skips.push(t);
  let unusable = 0;
  for (const o of rows) {
    const id = str(o.jobId);
    if (!id || str(o.updatedAt) === '') { unusable++; continue; }
    if (str(o.updatedAt) < from) continue;
    const p = proj.get(id);
    if (!p) { r.mismatches.push(line(file, `${id} row`, 'missing', 'present')); continue; }
    if (p.state !== str(o.state)) r.mismatches.push(line(file, `${id} state`, p.state, str(o.state)));
    else if (p.sha !== str(o.sha)) r.mismatches.push(line(file, `${id} sha`, str(p.sha).slice(0, 7), str(o.sha).slice(0, 7)));
  }
  if (unusable > 0) r.skips.push(`${file}: ${String(unusable)} row(s) without jobId/updatedAt`);
}

function checkStatus(dir: string, runs: readonly FoldedRun[], from: string, kind: 'push' | 'fix', r: FileCheck): void {
  const file = `nightly-${kind}-status.json`;
  const path = join(dir, file);
  if (!existsSync(path)) { r.skips.push(`${file}: missing, skipped`); return; }
  const o = readObj(path);
  if (!o) { r.mismatches.push(line(file, 'json', 'n/a', 'unreadable')); return; }
  if (str(o.finishedAt) === '') { r.mismatches.push(line(file, 'finishedAt', 'n/a', 'missing')); return; }
  if (str(o.finishedAt) < from) { r.skips.push(`${file}: predates the ledger, skipped`); return; }
  const l = runs.filter((x) => x.kind === kind).sort((a, b) => (a.endedAt ?? a.startedAt).localeCompare(b.endedAt ?? b.startedAt)).pop();
  if (!l) { r.mismatches.push(line(file, 'row', 'missing', 'present')); return; }
  const oldState = str(kind === 'push' ? o.verdict : o.state);
  if (l.verdict !== oldState) r.mismatches.push(line(file, 'state', l.verdict, oldState));
  const oldSha = str(kind === 'push' ? (o.pushedSha ?? o.sha) : o.sha);
  if (l.sha !== oldSha) r.mismatches.push(line(file, 'sha', l.sha.slice(0, 7), oldSha.slice(0, 7)));
  if (l.pushed !== o.pushed) r.mismatches.push(line(file, 'pushed', l.pushed, o.pushed));
}

/** Compare the folded ledger runs against the old status and history files in `dir`. */
export function verifyFiles(dir: string, runs: readonly FoldedRun[], from: string): FileCheck {
  const r: FileCheck = { mismatches: [], skips: [] };
  checkGateHistory(dir, runs, from, r);
  checkStatus(dir, runs, from, 'push', r);
  checkStatus(dir, runs, from, 'fix', r);
  return r;
}
