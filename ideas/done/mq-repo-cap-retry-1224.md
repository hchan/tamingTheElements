---
status: done
added: 2026-12-24
priority: high
sim: no
size: S
class: bug
---

# Retry a timed-out merge-queue repo run, and mark an unverified merge

## Problem

2026-12-24: the post-merge whole-project `tests/repo` run hit its 900 s cap (`FULL_RUN_CAP_MS` in `tools/ci/merge-queue-repo-guard.ts`). `repoTestsGuard` returned no new reds with a warn line, so merge 6b4e852a7 stayed on main with a real red (`tests/repo/e2e-raw-waits.test.ts`). The next merge's run took 171.7 s, so the cap was a one-off slow run.

## Fix

Retry a timed-out whole-project run exactly once with the same cap and judge the retry as usual. If the retry also times out, keep the merge, return an `unverified` flag, log a line starting `UNVERIFIED repo tests:` that names the merge, and leave a note in the coordinator's ready.md (shown by `coord:show`).

## Test

`tests/repo/merge-queue-repo-guard.test.ts` with an injected runner.

## Outcome

- `repoTestsGuard` retries a timed-out whole-project run once; two timeouts keep the merge, return `unverified`, log `UNVERIFIED repo tests: merge <sha> <subject> ...` and append the note to ready.md. Narrowed selections keep no cap. `tools/ci/merge-queue.ts` is unchanged.
- Worst case under the merge lock for a whole-project run: two 900 s caps (30 min, was 15 min), then the failing-file reruns if the retry is red. This is over the 20 min merge-lock SLO when both attempts are slow.
- Pinned by `tests/repo/merge-queue-repo-guard.test.ts`.
