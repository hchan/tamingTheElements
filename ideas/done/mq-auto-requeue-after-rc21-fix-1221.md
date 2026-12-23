---
status: done
added: 2026-12-21
priority: low
class: process
---

# Merge queue: auto-fix and requeue after an rc=21 with a known hint

The runner now prints `mq-hint:` lines after an rc=21 (tools/ci/mq-rc21-hints.ts). Follow-up: apply the two known fixes on the branch
(add the missing `added:` line to the done idea, rewrite the stale `ideas/in-progress/<slug>.md` citation in tests/e2e) as one commit, then
requeue once (like the rc=9 and rc=20 heals in tools/ci/mq-auto-merge-main.ts). Needs a test that a branch with the red lands after the heal.

## Outcome

`healRc21` in tools/ci/mq-auto-merge-main.ts (called from tools/ci/mq-runner.ts after an rc=21) applies the two known fixes as one commit in the branch worktree and requeues once per branch; unknown reds are not healed. Test: tests/repo/mq-rc21-heal.test.ts.
