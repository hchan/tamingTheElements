---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---

# merge:queue reuses a PC full-gate pass of the same tree

## Goal

Do not run tests/repo again under the merge lock when the merged tree already passed the full gate on the PC. Measured 2026-12-28: the post-merge run hit its 900 s cap twice (`repo-tests 1800.1s`, 2263 s in all) and gave no verdict.

## Files

- tools/ci/merge-queue-pc-pass.ts
- tools/ci/merge-queue.ts
- tools/ci/check-builder-result.ts
- tests/repo/merge-queue-pc-pass.test.ts

## Acceptance

- Skip only on an exact tree match with a full PC pass; a different tree, a red, cancelled, Mac or partial run, or a corrupt or missing record runs the tests.

## Outcome

`merge:queue` reads the evidence ledger and the branch worktree's check:builder result before it removes the worktree, and logs one `tests/repo skipped:` line. A result file written before `jobSha` existed does not count. The pc-gate tick is unchanged: a green status and push proof need the exact sha, so marking a merge commit covered by tree is not a small change.
