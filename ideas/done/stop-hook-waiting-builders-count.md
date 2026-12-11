---
status: done
priority: medium
added: 2026-12-08
---

# Stop hook undercounts builders waiting on their own run

`.claude/hooks/stop-agent-pool.sh` skips any agent output whose last lines show end_turn. A builder that stops while its own whole-repo run is still going ends its turn, so it reads as finished and the hook reports "~0 of 5" and orders launches past the cap. Count a builder as live while its worktree under `.claude/worktrees/<slug>` has an open claim (or a fresh run in progress) and its branch is not yet merged; test in `tests/repo/stop-agent-pool-hook.test.ts`. Split from stop-hook-stale-night-and-count.

## Progress

- DONE: a fresh claim on an unmerged .claude/worktrees/<slug> worktree counts as live without a bgjob (hook + test).
