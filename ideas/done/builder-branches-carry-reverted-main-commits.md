---
status: done
class: process
added: 2026-12-20
priority: high
---

# Builder branches that merged main during a reverted merge carry stray commits

Source: the coordinator, 2026-12-20 tick efficiency lines.

Three branches (hotbar, hero facing sweep, QA ledger, mq-add merge-main) picked up commits that main later dropped when the queue reverted a merge, then mq-add refused them with exit 79. `mq-add` (or `mq-add-merge-main`) should detect a base commit that is not an ancestor of main and offer the rebuild itself: reset to main and cherry-pick the branch-only commits.

files: tools/ci/mq-add-merge-main.ts and its test. acceptance: a fixture branch with a stray non-main commit is rebuilt to its own commits only.

## Outcome

mq-add-merge-main.ts now rebuilds a branch carrying stray non-main commits (reset to main, cherry-pick its own commits) instead of mq-add exiting 79. Test: tests/repo/mq-add-merge-main.test.ts ("stray base commits are rebuilt (real git)").
