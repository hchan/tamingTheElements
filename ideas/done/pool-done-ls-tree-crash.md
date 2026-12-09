---
status: done
added: 2026-12-01
---
# pool-done-ls-tree-crash

`pool:check --next` crashed when `git ls-tree` failed for one unmerged branch inside `queuedDoneReason`. A failing ls-tree is now skipped (that branch counts as "not done there"). Test: tests/repo/pool-check.test.ts.
