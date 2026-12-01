---
status: done
added: 2026-12-01
sim: no
size: S
---

# pool-check-next-slow

## Problem

`pnpm pool:check --next` printed nothing within 200 s (exit 124) on 2026-12-01, and once printed `fatal: Not a valid object name worktree-agent-...` from a git call on a vanished (deleted) worktree branch; this was not queuedDoneReason.

## Proposed fix

Profile one run (time per git call and per idea file), then: tolerate a vanished branch (catch the git failure, treat the worktree as gone, skip it), batch or cache git lookups per run, and bound total runtime (for example a 60 s budget; print the partial list and a "truncated" line instead of nothing). Exit 0 with partial output beats exit 124.

## Test

Unit test in tests/repo with a fake git runner: (a) a rev-parse on a missing branch yields a skipped worktree, not a thrown error or stderr `fatal:`; (b) a git stub that sleeps past the budget makes `--next` return partial output within the budget.

## Findings (2026-12-01, measured on the main checkout state, Mac load1 about 18)

Root cause: three O(ideas x something) git loops in the `--next` path, over 743 local branches (385 unmerged) and 173 brainstorm ideas.
- `queuedDoneReason` ran `git branch --no-merged` plus one `git ls-tree` per unmerged branch FOR EACH idea.
- `doneReason` / `mergedUnmoved` / `directCommitDone` ran `git log --oneline --grep=<slug> main` per idea: 530 full-history scans, 46 s.
- `allFilesTouchedSince` ran one path-limited `git log -1 --since` per Files: entry (53 calls, 6 s).

Measurements (wall clock of `pnpm -s pool:check --next`): before 281 s (killed by `timeout`, exit 124; second run 171 s); queued fix only 61 s (977 subprocesses, 58 s inside them); after all fixes 15 s (about 64 subprocesses, 11 s inside them).

Fix: `queuedDoneIndex` builds the slug -> branch index once (one `branch --no-merged`, one `cat-file --batch-check` for every branch's ideas/done tree id, one `cat-file --batch` for the distinct trees; a vanished branch answers `missing` and is skipped; equal to the old per-branch result on all 2266 done files of the real repo). `withLogGrepCache` (tools/ci/pool-git-cache.ts) answers the `--grep` logs from one `git log main` and the `--since` logs from one `git log --name-only`. The shared `git` runner mutes stderr so a vanished branch no longer prints `fatal:`.

Not done (kept here): the 60 s budget with a partial list and a "truncated" line; 45 `git show main:<idea>` calls (about 4 s) in the blocked-by path could be one `cat-file --batch`.
