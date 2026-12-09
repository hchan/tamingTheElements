---
status: done
added: 2026-12-01
---

# Night 2026-12-01 NOT PUSHED: gate:commit red in disk-guard/worktree-prune/git-env-isolation repo tests

## Problem

The 01:00 Mac `gate:commit` failed with 31 tests in 10 repo files (disk-guard-*, git-env-isolation, worktree-prune), e.g. "keeps a worktree created 90 min ago under the default 120 min guard: expected false to be true" (the `recent-reflog` keep reason was missing).

Cause (one line): the nightly runs the gate inside `<main>/.scratch/nightly-wt`, and the prune/disk-guard protection matched the absolute fixture path, so every fixture worktree (its path has `nightly-wt` as an ancestor dir) was "protected" and never reached the age rules. Fixed by de4e78d5d (match on the repo-relative path), merged 00:36 on 2026-12-01, after the tested sha was chosen.

Measured: the tree at `de4e78d5d^` extracted into a dir named `nightly-wt` fails the same 10 files (25 failed, 25 passed); current main extracted the same way passes the 2 prune files, and passes all 10 files (52 tests) in a normal worktree.

## Proposed fix

None beyond de4e78d5d; no code change in this WP. The next nightly tests a sha that contains it.

## Test

Existing regression: tests/repo/disk-guard-nested-nightly-wt.test.ts and the nested nightly-wt case in tests/repo/worktree-prune.test.ts.
