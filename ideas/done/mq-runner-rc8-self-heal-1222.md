---
status: in-progress
added: 2026-12-22
priority: high
class: process
sim: no
---

# mq-runner rc 8 self-heal

The merge queue holds about 50 rows at about 10 min each, so main moves more than 20 first-parent commits before a row runs and merge:queue refuses it with rc 8 (stale fork). Three rows needed a coordinator to merge main by hand and requeue.
Goal: like rc 20 (`retrySilentRevert`), on rc 8 merge main into the clean branch worktree (abort on conflict and fall back to dropping), log `mq: <branch> rc=8 merged main into the branch; requeued once`, requeue once per branch (own Set).

## Outcome

rc 8 now self-heals like rc 20 (`retryStaleFork` in tools/ci/mq-auto-merge-main.ts, own `retried8` Set in tools/ci/mq-runner.ts). Test: tests/repo/mq-runner-rc8-retry.test.ts.
