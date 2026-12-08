/**
 * Red triage (pure): classify a red PC gate so it is acted on, not dismissed. Input: failed files, the known-red list, whether the red
 * reproduces on the Mac and on the PC, and the suspect commits lastGreen..sha. Output: a class, ranked suspects, an idea slug and a brief.
 * known = every failure is a recorded known red. env-only = fails on the PC, passes on the Mac at the same sha (Linux-only). regression =
 * reproduces on both machines. flaky = does not reproduce on the PC. infra = nothing parsed or the verdict is unclear.
 * Proposal only: nothing here merges or reverts.
 */
import type { KnownRedEntry } from './known-red';
import { isKnownFailure } from './redmain-state';

export type Repro = 'pass' | 'fail' | 'unknown';
export type TriageClass = 'known' | 'env-only' | 'flaky' | 'regression' | 'infra';
export interface Suspect { sha: string; subject: string; files: readonly string[] }
export interface TriageInput {
  sha: string;
  failed: readonly string[];
  known: readonly KnownRedEntry[];
  macRepro: Repro;
  pcRepro: Repro;
  suspects: readonly Suspect[];
}
export interface TriageResult { class: TriageClass; suspects: Suspect[]; ideaSlug: string; brief: string }

const norm = (f: string): string => f.replace(/\\/g, '/').replace(/^\.\//, '');
/** `path/x.test.ts:12` -> `path/x.test.ts`. */
const stripLine = (f: string): string => norm(f).replace(/:\d+(:\d+)?$/, '');
/** `path/x.test.ts` and `path/x.ts` both -> `x`. */
const stem = (f: string): string => (stripLine(f).split('/').pop() ?? f).replace(/\.(test|spec)\.[a-z]+$/, '').replace(/\.[a-z]+$/, '');

/** How many touched files of a suspect overlap the failing files. Matching is by stem only: it covers the same path and a test with its source (`x.test.ts` and `x.ts`). */
export function overlapScore(s: Suspect, failing: readonly string[]): number {
  const stems = failing.map(stem);
  return s.files.filter((f) => stems.includes(stem(f))).length;
}

/** Suspects ranked by overlap with the failing files (stable: equal scores keep the given order). */
export function rankSuspects(suspects: readonly Suspect[], failing: readonly string[]): Suspect[] {
  return suspects.map((s, i) => ({ s, i, n: overlapScore(s, failing) })).sort((a, b) => b.n - a.n || a.i - b.i).map((x) => x.s);
}

export function classify(i: Pick<TriageInput, 'failed' | 'known' | 'macRepro' | 'pcRepro'>): TriageClass {
  if (i.failed.length === 0) return 'infra';
  if (i.failed.every((f) => isKnownFailure(i.known, f))) return 'known';
  if (i.pcRepro === 'fail' && i.macRepro === 'pass') return 'env-only';
  if (i.macRepro === 'fail' && i.pcRepro !== 'pass') return 'regression';
  if (i.pcRepro === 'pass' || (i.pcRepro === 'unknown' && i.macRepro === 'pass')) return 'flaky';
  return 'infra';
}

const NEXT: Record<TriageClass, string> = {
  known: 'No action: every failure is a recorded known red.',
  flaky: 'Does not reproduce on the PC: record a known-red entry only after repeat runs before and after (the coordinator acks it).',
  infra: 'Nothing conclusive: read `pnpm pc:gate status` and the newest gate log before filing a fix.',
  'env-only': 'Fails on the PC (Linux) but passes on the Mac at the same sha: fix the environment dependence (paths, case, fonts, timing, locale), not the logic. Proposal only; never revert for this.',
  regression: 'Reproduces on both machines: fix forward with the top suspect first. A revert is a proposal for the coordinator, never automatic.',
};

export function triage(i: TriageInput): TriageResult {
  const cls = classify(i);
  const suspects = rankSuspects(i.suspects, i.failed);
  const short = i.sha.slice(0, 7);
  const failing = i.failed.length > 0 ? i.failed.map((f) => `- ${f}`).join('\n') : '- (none parsed; read the log)';
  const sus = suspects.length > 0
    ? suspects.slice(0, 5).map((s) => `- ${s.sha.slice(0, 7)} ${s.subject} (${String(overlapScore(s, i.failed))} overlapping of ${String(s.files.length)} files)`).join('\n')
    : '- (no suspect commits recorded)';
  const fix = filesIdea(cls)
    ? '\nSuggested: fix in a worktree, then `corepack pnpm merge:queue --fix`; re-run the same failing specs on the PC (e2e router or `pnpm pc:gate`) plus gate:commit on merged main.\n'
    : '';
  const brief = `Brief (S): PC gate red at ${short} is ${cls} (PC ${i.pcRepro}, Mac ${i.macRepro}).\nFailing (file:line):\n${failing}\nSuspects (best first):\n${sus}\n${NEXT[cls]}\n${fix}`;
  return { class: cls, suspects, ideaSlug: `red-${cls}-${short}`, brief };
}

/** env-only and regression get an idea file; the other classes only a notice line. */
export const filesIdea = (c: TriageClass): boolean => c === 'env-only' || c === 'regression';

export function ideaText(r: TriageResult, sha: string, today: string): string {
  return `---\nstatus: idea\nsize: S\nadded: ${today}\npriority: high\n---\n# Red ${r.class} at ${sha.slice(0, 7)}: fix the PC gate failure\n\n${r.brief}`;
}
