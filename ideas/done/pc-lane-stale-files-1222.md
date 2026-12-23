---
status: done
added: 2026-12-22
priority: high
size: S
sim: no
class: bug
---
# PC lane "stale files": it was a cumulative gate log, not the checkout

Report: unit-lane job raw-20261223-024750-unit-fdd88f appeared to test a tree with files the commit had deleted (ideas-queue, ideas-links, parity reds on `brainstorm/*.md`).

Finding: the checkout is exact. The job's source is a snapshot commit whose tree equals aaa43dc13, and `git checkout --detach` plus `git clean -fdq -e node_modules` (tools/ci/pc-job.ts) remove deleted files. The reds were old: `stepLogger` in tools/ci/gate.ts appended to `<tte-gate>/gate-logs/<step>.log` in the reused lane clone, so the fetched test.log held every earlier job's output (418 MB, 2928 test files, 1115 FAIL lines). The only red of that job's own run (last Start at 19:54:36) is tools-ci-cli-referenced (cherry-empty-worktrees.ts).

## Outcome

`stepLogger` now truncates a step log on its first chunk and appends after. Test: tests/repo/gate-step-log-truncate.test.ts. The PC side needs no redeploy: the lane clone runs gate.ts from the tested commit.
