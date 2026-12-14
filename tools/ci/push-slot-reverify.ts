/**
 * Red-spec re-verify push pick (push-deadline fix, owner 2026-12-14: origin/main sat 58 h unpushed behind a new-red nightly whose red
 * specs had already passed again). Pure: no git, no files, no clock. The caller injects `explain` (tools/ci/evidence.ts `explain`, which
 * returns [] only when every required check, including a passed red-spec re-verify, counts for the candidate) and the ancestry test.
 * Push S only when: S is on main, strictly ahead of origin/main (a plain fast-forward) and explain(S) is empty. Anything else is the
 * caller's existing blocker, unchanged. Tests: tests/repo/push-slot-reverify.test.ts.
 */
import type { SlotPick } from './push-slot-pick';

export interface ReverifyInput {
  /** The slot's candidate (pickSlot23Sha): a sha or the picker's blocker. */
  readonly pick: SlotPick;
  /** Reasons the evidence is insufficient for this sha; empty means it counts. */
  readonly explain: (sha: string) => readonly string[];
  /** True when `a` is an ancestor of (or equal to) `b`. */
  readonly isAncestor: (a: string, b: string) => boolean;
  readonly originSha: string;
}
export type ReverifyPick = { push: true; sha: string } | { push: false; why: string };

export function pickReverify(i: ReverifyInput): ReverifyPick {
  if ('blocker' in i.pick) return { push: false, why: i.pick.blocker };
  const sha = i.pick.sha;
  if (!i.isAncestor(sha, 'main')) return { push: false, why: `${sha.slice(0, 7)} is not on main` };
  if (i.isAncestor(sha, i.originSha)) return { push: false, why: `${sha.slice(0, 7)} is already on origin` };
  if (!i.isAncestor(i.originSha, sha)) return { push: false, why: `${sha.slice(0, 7)} is not a descendant of origin/main` };
  const why = i.explain(sha);
  if (why.length > 0) return { push: false, why: why.join('; ') };
  return { push: true, sha };
}
