---
status: done
added: 2026-12-15
priority: medium
---
# pool:check held-done still lists hero-silhouette-proportions

After pool-check-held-done-false-positive, `pool:check --next` still printed `held-done 1: hero-silhouette-proportions (ad4c42e1)`.

## Findings

- The hit came from `builtOnBranchIndex` ("built on unmerged branch"), which never called `branchIsFalseDone`.
- The branch commit c003299b0 has the same subject as main's 7bf8bbd34, but that sits 13689 commits back, outside the `-3000` subject window; `git cherry` marks it `+` (patch differs), so only the subject check could match.

## Fix

- `branchDuplicatesMain`: patch-id equality via `git cherry`, subject check falls back to a whole-history `--grep`; applied to built-on-branch hits too.
- `branchDoneIsStale`: a reopened idea (done twin inherited from the merge-base, open in brainstorm on main) is not held-done.
- tests/repo/pool-done-duplicate-real-git.test.ts uses a temp git repo.
