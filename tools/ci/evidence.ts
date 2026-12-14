/**
 * Append-only evidence ledger (rearch slice 5, shadow mode: not wired into any gate or pusher yet).
 * JSONL rows at `<git common dir>/tte-gate/evidence.jsonl` (outside the tree, so never committed).
 * `pushable`, `explain` and `explainPush` are pure.
 */
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, renameSync, statSync, writeFileSync } from 'node:fs';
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
  /** Only on an `e2e-specs` row: sha of the full run whose red specs this row re-verified at the candidate sha. */
  reverifyOf?: string;
  /** Only on an `e2e-specs` row: the specs that were re-run. */
  specs?: string[];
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

/** Evidence rows; `unreadable` (set by readEvidence, `file:line` each) lists lines that could not be read. */
export type Evidence = readonly EvidenceRow[] & { readonly unreadable?: readonly string[] };

/**
 * Malformed lines are never thrown, but never silent either: each is reported on stderr as `file:line` and listed in a
 * non-enumerable `unreadable` property, which makes `explain` (so `pushable` and `explainPush`) refuse. A lost row may have been the red one.
 * A missing file is an empty ledger.
 */
export function readEvidence(path: string): EvidenceRow[] {
  const rows: EvidenceRow[] = [];
  if (!existsSync(path)) return rows;
  const unreadable: string[] = [];
  readFileSync(path, 'utf8').split('\n').forEach((line, i) => {
    if (line.trim() === '') return;
    let ok = false;
    try {
      const v: unknown = JSON.parse(line);
      if (isRow(v)) { rows.push(v); ok = true; }
    } catch { /* reported below */ }
    if (!ok) {
      unreadable.push(`${path}:${i + 1}`);
      process.stderr.write(`evidence: unreadable row at ${path}:${i + 1}, treating the ledger as not pushable\n`);
    }
  });
  Object.defineProperty(rows, 'unreadable', { value: unreadable, enumerable: false });
  return rows;
}

/** Rows plus the count of unreadable lines (main's readEvidence already warns on stderr per line). */
export function readEvidenceCounted(path: string): { rows: EvidenceRow[]; torn: number } {
  const rows = readEvidence(path);
  return { rows, torn: (rows as Evidence).unreadable?.length ?? 0 };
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

/**
 * Alternative proof for e2e-full: the newest `e2e-specs` re-verify row at the candidate (ok, or red with only known reds) names the sha of the
 * newest e2e-full row in the ledger (any sha, full or important coverage) and is newer than it, and a PC `gate-commit` ok row exists for the candidate.
 */
function reverifyProof(rc: ReleaseCandidate, ev: readonly EvidenceRow[]): boolean {
  let fullIdx = -1;
  ev.forEach((r, i) => { if (r.check === 'e2e-full' && (r.coverage === 'full' || r.coverage === 'important')) fullIdx = i; });
  const full = ev[fullIdx];
  if (full === undefined) return false;
  let rvIdx = -1;
  ev.forEach((r, i) => { if (r.sha === rc.sha && r.tree === rc.tree && r.check === 'e2e-specs' && r.reverifyOf !== undefined) rvIdx = i; });
  const rv = ev[rvIdx];
  if (rv === undefined || rvIdx < fullIdx || rv.reverifyOf !== full.sha) return false;
  if (!(rv.verdict === 'ok' || (rv.verdict === 'red' && rv.knownRed === true))) return false;
  return ev.some((r) => r.sha === rc.sha && r.tree === rc.tree && r.check === 'gate-commit' && r.verdict === 'ok' && r.ranOn === 'pc');
}

/** Reasons the evidence is insufficient; empty when both checks count. */
export function explain(rc: ReleaseCandidate, ev: Evidence): string[] {
  const out: string[] = [];
  if (ev.unreadable !== undefined && ev.unreadable.length > 0) out.push(`evidence ledger unreadable: ${ev.unreadable.join(', ')}`);
  for (const c of ['gate-commit', 'e2e-full'] as const) {
    const p = problem(rc, ev, c);
    if (p !== undefined && !(c === 'e2e-full' && reverifyProof(rc, ev))) out.push(p);
  }
  return out;
}

export function pushable(rc: ReleaseCandidate, ev: Evidence, originMainIsAncestor: boolean): boolean {
  return originMainIsAncestor && explain(rc, ev).length === 0;
}

/** Full reason list including the ancestry piece. Empty when pushable. */
export function explainPush(rc: ReleaseCandidate, ev: Evidence, originMainIsAncestor: boolean): string[] {
  const out = explain(rc, ev);
  if (!originMainIsAncestor) out.push('origin/main is not an ancestor of the candidate (would not fast-forward)');
  return out;
}

/**
 * Ledger pruning (pure; pruneEvidenceFile applies it to the file). Drops rows older than `keepDays` before `nowIso`, but always keeps the newest row
 * (latest `at`, later row on ties) of each check type. Rows with an unreadable date are kept. Input order is preserved.
 */
export function pruneEvidence(rows: readonly EvidenceRow[], nowIso: string, keepDays = 30): EvidenceRow[] {
  const cutoff = Date.parse(nowIso) - keepDays * 86_400_000;
  const newest = new Map<EvidenceCheck, number>();
  rows.forEach((r, i) => {
    const t = Date.parse(r.at);
    const cur = newest.get(r.check);
    if (Number.isNaN(t)) return;
    if (cur === undefined || t >= Date.parse(rows[cur]?.at ?? '')) newest.set(r.check, i);
  });
  return rows.filter((r, i) => {
    const t = Date.parse(r.at);
    return Number.isNaN(t) || Number.isNaN(cutoff) || t >= cutoff || newest.get(r.check) === i;
  });
}

/**
 * Applies pruneEvidence to the ledger file. Unreadable (torn) lines are kept as they are, in place. Writes a temp file then
 * renames it; does nothing when no row is dropped. Returns the number of rows dropped.
 */
export function pruneEvidenceFile(path: string, nowIso: string, keepDays = 30): number {
  if (!existsSync(path)) return 0;
  const lines = readFileSync(path, 'utf8').split('\n').filter((l) => l.trim() !== '');
  const parsed = lines.map((line): EvidenceRow | string => {
    try {
      const v: unknown = JSON.parse(line);
      return isRow(v) ? v : line;
    } catch { return line; }
  });
  const rows = parsed.filter((p): p is EvidenceRow => typeof p !== 'string');
  const kept = new Set<EvidenceRow>(pruneEvidence(rows, nowIso, keepDays));
  const dropped = rows.length - kept.size;
  if (dropped === 0) return 0;
  const out = parsed.filter((p) => typeof p === 'string' || kept.has(p)).map((p) => (typeof p === 'string' ? p : JSON.stringify(p)));
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, `${out.join('\n')}\n`);
  renameSync(tmp, path);
  return dropped;
}
