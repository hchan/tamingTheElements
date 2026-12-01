/**
 * Guarded Case A re-run (owner sign-off 2026-12-01): the 23:00 Mac precheck `gate:commit` is red on the tested sha, but the PC gate
 * (tte-gate/pc-gate-status.json, as `pnpm pc:gate status` reads it) PASSED that exact sha (state pass at it, or lastGreenSha is it).
 * Then the 02:00 push may re-run `gate:commit` ONCE on the Mac after a clean install; the push still needs that re-run green.
 * Marker tte-gate/nightly-case-a-rerun.json (sha + time) records that the re-run was used tonight (a marker older than
 * MARKER_TTL_MS is an earlier night's and ignored). Anything else (no PC verdict, another sha, PC red) keeps today's rule: a red
 * precheck is final. Tests: tests/repo/nightly-case-a.test.ts.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appendRun, type RunRow } from './run-ledger';

/** A used marker counts for this long (one night; the 23:00 to 02:00 window is 3 h). */
export const MARKER_TTL_MS = 20 * 3_600_000;

export interface CaseAInput {
  /** The sha the push would test. */
  readonly tested: string;
  /** The 23:00 precheck verdict for that exact sha: only 'red' can allow a re-run. */
  readonly precheck: 'red' | 'green' | 'none';
  /** PC gate stored status: its current sha/state and last green sha. */
  readonly pc: { readonly sha?: string | null; readonly state?: string | null; readonly lastGreenSha?: string | null };
  /** True when the guarded re-run was already used tonight (marker). */
  readonly rerunUsedTonight: boolean;
}

/** True when exactly one Mac re-run is allowed. Pure. */
export function caseARerunAllowed(i: CaseAInput): boolean {
  if (i.tested === '' || i.precheck !== 'red' || i.rerunUsedTonight) return false;
  return (i.pc.state === 'pass' && i.pc.sha === i.tested) || i.pc.lastGreenSha === i.tested;
}

export const caseAMarkerPath = (dir: string): string => join(dir, 'nightly-case-a-rerun.json');

/** True when a marker written within MARKER_TTL_MS of `now` exists. Unreadable means no marker. */
export function caseAUsedTonight(dir: string, now: Date): boolean {
  try {
    const v = JSON.parse(readFileSync(caseAMarkerPath(dir), 'utf8')) as { at?: unknown };
    const t = typeof v.at === 'string' ? Date.parse(v.at) : NaN;
    return Number.isFinite(t) && now.getTime() - t < MARKER_TTL_MS;
  } catch {
    return false;
  }
}

export function writeCaseAMarker(dir: string, sha: string, now: Date): void {
  writeFileSync(caseAMarkerPath(dir), `${JSON.stringify({ schema: 1, sha, at: now.toISOString() })}\n`);
}

/** The PC gate stored status, tolerant: missing or corrupt gives {}. */
export function readPcStatus(dir: string): CaseAInput['pc'] {
  try {
    const v = JSON.parse(readFileSync(join(dir, 'pc-gate-status.json'), 'utf8')) as Record<string, unknown>;
    const s = (x: unknown): string | null => (typeof x === 'string' ? x : null);
    return { sha: s(v.sha), state: s(v.state), lastGreenSha: s(v.lastGreenSha) };
  } catch {
    return {};
  }
}

/**
 * Dual-write to the single run ledger (tools/ci/run-ledger.ts) after a status file write. Never throws and never changes an exit
 * code or a status file: appendRun throws off macOS, and any failure is one stderr line. The status files stay the source of truth.
 */
export function appendRunSafe(dir: string, row: Omit<RunRow, 'v' | 'event' | 'machine'>): void {
  try {
    appendRun(dir, { v: 1, event: 'end', machine: 'mac', ...row });
  } catch (e) {
    process.stderr.write(`run-ledger: append failed (${row.kind} ${row.runId}): ${e instanceof Error ? e.message : String(e)}\n`);
  }
}
