---
status: idea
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
