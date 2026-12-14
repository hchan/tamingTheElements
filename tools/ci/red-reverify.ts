/**
 * Re-verify plan (push-deadline t2, pure: no fs, git, clock). The newest full nightly run found NEW reds at sha B; when the PC gate's newest
 * green sha S descends from B and is ahead of origin/main, those spec files are re-run on S (tools/ci/red-reverify-run.ts) and the result is
 * recorded as an `e2e-specs` evidence row with `reverifyOf: B`. Tests: tests/repo/red-reverify.test.ts.
 */
import type { EvidenceRow } from './evidence';

export const MAX_SPECS = 20;
/** Daytime window in local minutes: 07:00 inclusive to 22:30 exclusive (the nightly window is the rest). */
export const DAY_START_MIN = 7 * 60;
export const DAY_END_MIN = 22 * 60 + 30;

export interface ReverifyInput {
  nightly: { state: string; sha: string; unrecorded: readonly { file: string }[] } | undefined;
  /** PC gate lastGreenSha (S). */
  lastGreenSha: string | null;
  /** B is an ancestor of S. */
  bIsAncestorOfS: boolean;
  sOnMain: boolean;
  sAheadOfOrigin: boolean;
  evidence: readonly EvidenceRow[];
  /** Local minutes since midnight (OS clock). */
  localMinutes: number;
  deadline?: boolean;
}

export type ReverifyPlan = { run: true; S: string; B: string; specs: string[] } | { run: false; reason: string };

const skip = (reason: string): ReverifyPlan => ({ run: false, reason });

export function reverifyPlan(i: ReverifyInput): ReverifyPlan {
  const n = i.nightly;
  if (n === undefined) return skip('no nightly status');
  if (n.state !== 'red') return skip(`newest nightly is ${n.state}, not red`);
  if (n.unrecorded.length === 0) return skip('newest nightly has no unrecorded (new) failures');
  const S = i.lastGreenSha;
  if (S === null || S === '') return skip('PC gate has no lastGreenSha');
  const B = n.sha;
  if (!i.bIsAncestorOfS) return skip(`nightly sha ${B.slice(0, 9)} is not an ancestor of PC green ${S.slice(0, 9)}`);
  if (!i.sOnMain) return skip(`PC green ${S.slice(0, 9)} is not on main`);
  if (!i.sAheadOfOrigin) return skip(`PC green ${S.slice(0, 9)} is not ahead of origin/main`);
  // Only a conclusive row (ok or red) counts: a not-run or infra-lost attempt may be retried.
  if (i.evidence.some((r) => r.check === 'e2e-specs' && r.sha === S && r.reverifyOf === B && (r.verdict === 'ok' || r.verdict === 'red'))) {
    return skip(`already re-verified ${B.slice(0, 9)} at ${S.slice(0, 9)}`);
  }
  if (i.deadline !== true && (i.localMinutes < DAY_START_MIN || i.localMinutes >= DAY_END_MIN)) return skip('outside 07:00-22:30 and not --deadline');
  const specs = [...new Set(n.unrecorded.map((t) => t.file))].sort();
  if (specs.length > MAX_SPECS) return skip(`${String(specs.length)} red spec files exceed the cap of ${String(MAX_SPECS)}`);
  return { run: true, S, B, specs };
}
