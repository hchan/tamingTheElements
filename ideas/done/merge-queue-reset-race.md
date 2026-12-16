---
status: done
added: 2026-12-16
priority: high
---

# merge-queue reset "race" dropped 386d8e566: investigated, no race

## Findings (2026-12-16)
- main reflog: `386d8e566 merge architecture-weather-effects-live` (03:16:05), then `reset: moving to f4e31e0fd` (03:16:34), then the next merge. f4e31e0fd is that same run's recorded pre-merge sha.
- ~/claudetmp/mq-runner.log (same minute): `merge:queue: reverted; new red: pnpm typecheck` (tests/repo/docs-planned-paths.test.ts(11,92) TS2345) and `mq: architecture-weather-effects-live rc=7`. So ONE run merged, its typecheck failed, and it rolled back its own merge: the designed new-red revert (EXIT_NEW_RED), not a second run's reset.
- No overlap: the other run (`worktree-agent-af4b87c9...`) exited rc=8 (stale fork) BEFORE the weather run started and only merged later (5afd8c63e), serialised by the merge lock. The runner is sequential (mq-runner.sh).
- Every rollback in tools/ci/merge-queue.ts already goes through `resetIfOurs(pre, mergeSha)` (since ced09dc9b): HEAD must equal our merge commit and its first parent must equal `pre`, tracked edits refuse. tests/repo/merge-queue-safety.test.ts covers a commit landing on top (resetIfOurs returns false) and dirty tracked edits. No code change needed.
- The doc fix was "lost" because the branch's own typecheck was red (docs-planned-paths.test.ts); it was restored by 977b1aff8.

## Follow-up (not done)
- The reverted branch's idea stays queued/removed silently from the runner's view; consider the runner re-listing branches reverted with rc=7 so the owner sees them (runner script lives outside the repo).
