---
status: done
added: 2026-12-20
priority: medium
---

# mq-add and e2e router guards

Process efficiency (tools/ci only), tests in tests/repo/mq-add-router-guards.test.ts:

1. mq-add refuses (exit 9) a branch that deletes test files when its tip subject lacks split/delete/remove/drop/move, instead of queueing a row the runner drops with rc=9. It shares the runner predicate `deletedTestsMessage`.
2. mq-add prints the branch's latest `e2e ran on:` line (from `.scratch/*.log|txt|out`, else `.scratch/e2e-result.json`), or "no ran-on line found" (`tools/ci/mq-add-ran-on.ts`).
3. The e2e router prints "NOT proof for HEAD" at start and refuses to queue a non-full run from a worktree with uncommitted tracked changes unless `--allow-dirty` is passed.

## Outcome

Shipped: merge 77f8353fa.
