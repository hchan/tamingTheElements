/**
 * 23:00 precheck: after the full e2e is queued, `nightly-e2e.ts submit` runs `gate:commit` on the tip sha it checked out in the
 * detached worktree (credentials stripped, pushes disabled, same caps as the 02:00 push), so a red gate is known at 23:00 and not
 * first at 02:00. Report: tte-gate/nightly-precheck.json, shown by `pnpm nightly:status`. It never changes the submit exit code.
 * Pure logic and file helpers only; the runner lives in nightly-e2e.ts. Tests: tests/repo/nightly-e2e-cli.test.ts.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appendEvidence, type EvidenceRow } from './evidence';

/** Lines of a failed gate:commit kept in the precheck status. */
export const PRECHECK_TAIL_LINES = 30;
/** Cap for the precheck gate (the same as the 02:00 push gate, GATE_TIMEOUT_MS). */
export const PRECHECK_TIMEOUT_MS = 90 * 60_000;

export interface PrecheckStatus {
  readonly schema: 1;
  readonly sha: string;
  readonly pass: boolean;
  readonly finishedAt: string;
  /** Last lines of the gate output, only when it failed. */
  readonly tail?: readonly string[];
  /** Failing test names/files parsed from the output (capped at PRECHECK_FAILING_MAX), only when it failed. */
  readonly failing?: readonly string[];
}

/** Cap for the failing names kept in the precheck status. */
export const PRECHECK_FAILING_MAX = 20;
const FAIL_NAME = /^\s*(?:FAIL|\u00d7)\s+(.+?)\s*$/;
const TSC_NAME = /^(\S+?)\(\d+,\d+\): error (TS\d+)/;

export const precheckPath = (dir: string): string => join(dir, 'nightly-precheck.json');

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
/** Lines that name a failure (vitest FAIL/×, thrown errors, tsc/eslint errors, ELIFECYCLE). */
const FAILURE_LINE = /(\bFAIL\b|\u00d7|\bAssertionError\b|\bError\b|error TS\d+|\berror\b.*\bat\b|ELIFECYCLE|exit(?:ed)? (?:code )?[1-9])/;

/** The last `n` non-empty lines, colour codes stripped. */
export function tailLines(r: { stdout: string; stderr: string }, n = PRECHECK_TAIL_LINES): string[] {
  return `${r.stdout}\n${r.stderr}`.replace(ANSI, '').split('\n').filter((l) => l.trim() !== '').slice(-n);
}

/** The lines that name the failure (capped at `n`, from the end), else the plain tail: a red gate must not show a column of passes. */
export function failureLines(r: { stdout: string; stderr: string }, n = PRECHECK_TAIL_LINES): string[] {
  const all = tailLines(r, Number.MAX_SAFE_INTEGER);
  const hits = all.filter((l) => FAILURE_LINE.test(l));
  return (hits.length > 0 ? hits : all).slice(-n);
}

/** Failing test names (vitest FAIL lines) and tsc error files from a red gate:commit, colour stripped, unique, capped. */
export function failingNames(r: { stdout: string; stderr: string }, n = PRECHECK_FAILING_MAX): string[] {
  const out = new Set<string>();
  for (const l of tailLines(r, Number.MAX_SAFE_INTEGER)) {
    const f = FAIL_NAME.exec(l);
    const t = TSC_NAME.exec(l);
    const name = f ? f[1] : t ? `${t[1] ?? ''} ${t[2] ?? ''}` : '';
    if (name) out.add(name.slice(0, 200));
  }
  return [...out].slice(0, n);
}

/** Not-run reason of a red precheck: first 3 failing names plus the `(N)` count; keeps the `precheck failed` prefix (nightly-precheck-retry.ts). */
export function precheckReason(sha: string, failing: readonly string[]): string {
  const head = `precheck failed at ${sha.slice(0, 7)}`;
  if (failing.length === 0) return `${head}; not submitted`;
  return `${head}: ${failing.slice(0, 3).join(', ')} (${failing.length}); not submitted`;
}

/** One line for the fixer prompt and the needs-human note: the failing names of a red precheck at `sha`, else ''. */
export function precheckNote(s: PrecheckStatus | PrecheckCorrupt | undefined, sha: string): string {
  if (s && 'kind' in s) return `the 23:00 precheck result is unreadable (${s.file}: ${s.why}); its state at ${sha.slice(0, 7)} is UNKNOWN, not clear`;
  if (!s || s.pass || s.sha !== sha) return '';
  const names = s.failing ?? [];
  return `the 23:00 precheck gate:commit FAILED at ${sha.slice(0, 7)}${names.length ? `: ${names.join('; ')}` : ' (no test names parsed; see nightly-precheck.json tail)'}`;
}

export function makePrecheck(sha: string, pass: boolean, finishedAt: string, out?: { stdout: string; stderr: string }): PrecheckStatus {
  const failing = !pass && out ? failingNames(out) : [];
  return { schema: 1, sha, pass, finishedAt, ...(!pass && out ? { tail: failureLines(out) } : {}), ...(failing.length ? { failing } : {}) };
}

export function writePrecheck(dir: string, s: PrecheckStatus): void {
  writeFileSync(precheckPath(dir), `${JSON.stringify(s, null, 2)}\n`);
}

/** A precheck file that exists but cannot be used (torn JSON, wrong schema): unknown, never all-clear. */
export interface PrecheckCorrupt {
  readonly kind: 'corrupt';
  readonly file: string;
  readonly why: string;
}

/** Like readPrecheck, but a present-and-unusable file is `{kind:'corrupt'}` naming it; only a missing file is undefined. */
export function readPrecheckChecked(dir: string): PrecheckStatus | PrecheckCorrupt | undefined {
  const file = precheckPath(dir);
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'ENOENT' ? undefined : { kind: 'corrupt', file, why: `unreadable: ${(e as Error).message}` };
  }
  try {
    const v = JSON.parse(text) as Partial<PrecheckStatus>;
    if (v.schema === 1 && typeof v.sha === 'string' && typeof v.pass === 'boolean' && typeof v.finishedAt === 'string') return v as PrecheckStatus;
    return { kind: 'corrupt', file, why: 'not a schema 1 precheck status' };
  } catch (e) {
    return { kind: 'corrupt', file, why: `invalid JSON: ${(e as Error).message}` };
  }
}

export function readPrecheck(dir: string): PrecheckStatus | undefined {
  try {
    const v = JSON.parse(readFileSync(precheckPath(dir), 'utf8')) as Partial<PrecheckStatus>;
    return v.schema === 1 && typeof v.sha === 'string' && typeof v.pass === 'boolean' && typeof v.finishedAt === 'string' ? (v as PrecheckStatus) : undefined;
  } catch {
    return undefined;
  }
}

export function describePrecheck(s: PrecheckStatus | undefined): string[] {
  if (!s) return [];
  const head = `precheck gate:commit at ${s.sha.slice(0, 7)}: ${s.pass ? 'pass' : 'FAIL'}`;
  const tail = s.pass ? [] : (s.tail ?? []).map((l) => `  | ${l}`);
  const names = !s.pass && s.failing?.length ? [`  failing: ${s.failing.join('; ')}`] : [];
  return [head, ...names, ...tail];
}

/**
 * Shadow evidence (rearch slice 5): append one ledger row to `<dir>/evidence.jsonl` (dir = the shared tte-gate dir).
 * `tree` is looked up lazily; no tree or any error means no row. Best effort: NEVER throws, never changes a verdict.
 */
export function recordEvidence(dir: string, row: Omit<EvidenceRow, 'tree'>, tree: () => string): void {
  try {
    const t = tree().trim();
    if (t === '' || row.sha === '') return;
    appendEvidence({ ...row, tree: t }, join(dir, 'evidence.jsonl'));
  } catch { /* the ledger is shadow only */ }
}
