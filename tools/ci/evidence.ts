/**
 * Append-only evidence ledger (rearch slice 5, shadow mode: not wired into any gate or pusher yet).
 * JSONL rows at `<git common dir>/tte-gate/evidence.jsonl` (outside the tree, so never committed).
 * `pushable`, `explain` and `explainPush` are pure.
 */
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Coverage, Verdict } from './result';

export type EvidenceCheck = 'unit' | 'gate-commit' | 'e2e-full' | 'e2e-specs';

export interface EvidenceRow {
  sha: string;
  tree: string;
  check: EvidenceCheck;
  verdict: Verdict;
  coverage: Coverage;
  ranOn: string;
  at: string;
  logRef: string;
  /** A red e2e-full whose failures are all recorded in known-red.json. Only e2e-full may use it. */
  knownRed?: boolean;
}

export interface ReleaseCandidate {
  sha: string;
  tree: string;
}

const CHECKS: readonly string[] = ['unit', 'gate-commit', 'e2e-full', 'e2e-specs'];
const VERDICTS: readonly string[] = ['ok', 'red', 'infra-lost', 'not-run', 'usage'];

export const defaultEvidencePath = (gitCommonDir: string): string => join(gitCommonDir, 'tte-gate', 'evidence.jsonl');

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

export function appendEvidence(row: EvidenceRow, path: string): void {
  mkdirSync(dirname(path), { recursive: true });
  // A writer that died mid-row leaves no trailing newline; start a fresh line so this row is not glued onto the partial one.
  const needsNewline = existsSync(path) && statSync(path).size > 0 && lastByte(path) !== 0x0a;
  appendFileSync(path, `${needsNewline ? '\n' : ''}${JSON.stringify(row)}\n`);
}

const isRow = (v: unknown): v is EvidenceRow => {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  return typeof r.sha === 'string' && typeof r.tree === 'string' && typeof r.check === 'string' && CHECKS.includes(r.check) &&
    typeof r.verdict === 'string' && VERDICTS.includes(r.verdict) && (r.coverage === 'full' || r.coverage === 'partial' || r.coverage === 'important' || r.coverage === 'rest') &&
    typeof r.ranOn === 'string' && typeof r.at === 'string' && typeof r.logRef === 'string';
};

/** Malformed lines are skipped, never thrown. A missing file is an empty ledger. */
export function readEvidence(path: string): EvidenceRow[] {
  if (!existsSync(path)) return [];
  const rows: EvidenceRow[] = [];
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (line.trim() === '') continue;
    try {
      const v: unknown = JSON.parse(line);
      if (isRow(v)) rows.push(v);
    } catch { /* skip */ }
  }
  return rows;
}

/**
 * Owner request 2026-12-01 (important-only nightly): an `important`-tier e2e run is push proof for e2e-full, like a full run.
 * A `rest`-only run is not. Every other check still needs `full`.
 */
const counts = (check: 'gate-commit' | 'e2e-full', c: Coverage): boolean => c === 'full' || (check === 'e2e-full' && c === 'important');

/** Why the check does not count, or undefined when it does. The newest matching row wins (rows are appended in time order). */
function problem(rc: ReleaseCandidate, ev: readonly EvidenceRow[], check: 'gate-commit' | 'e2e-full'): string | undefined {
  const rows = ev.filter((r) => r.sha === rc.sha && r.tree === rc.tree && r.check === check);
  const row = rows[rows.length - 1];
  if (row === undefined) return `${check}: no evidence for ${rc.sha.slice(0, 9)}`;
  if (row.verdict === 'ok') return counts(check, row.coverage) ? undefined : `${check}: ok but coverage is ${row.coverage}`;
  if (check === 'e2e-full' && row.verdict === 'red' && row.knownRed === true) {
    return counts(check, row.coverage) ? undefined : `${check}: known-red but coverage is ${row.coverage}`;
  }
  return `${check}: verdict ${row.verdict}`;
}

/** Reasons the evidence is insufficient; empty when both checks count. */
export function explain(rc: ReleaseCandidate, ev: readonly EvidenceRow[]): string[] {
  const out: string[] = [];
  for (const c of ['gate-commit', 'e2e-full'] as const) {
    const p = problem(rc, ev, c);
    if (p !== undefined) out.push(p);
  }
  return out;
}

export function pushable(rc: ReleaseCandidate, ev: readonly EvidenceRow[], originMainIsAncestor: boolean): boolean {
  return originMainIsAncestor && explain(rc, ev).length === 0;
}

/** Full reason list including the ancestry piece. Empty when pushable. */
export function explainPush(rc: ReleaseCandidate, ev: readonly EvidenceRow[], originMainIsAncestor: boolean): string[] {
  const out = explain(rc, ev);
  if (!originMainIsAncestor) out.push('origin/main is not an ancestor of the candidate (would not fast-forward)');
  return out;
}
