---
status: done
priority: medium
added: 2026-12-22
---

# mq-add: cheap tree guards for source changes

Two merge-queue rows were reverted after merging (rc 21) by `tests/repo/file-size.test.ts` and `tests/repo/no-host-literals.test.ts`, which the mq-add guard only ran when tests changed.

## Outcome

`treeGuardTests` (now in `tools/ci/mq-add-tree-guards.ts`, re-exported from `tools/ci/mq-add-guard.ts`) also returns `SOURCE_GUARD_TESTS` (file-size, no-host-literals) when a non-test .ts/.tsx/.mjs/.sh file under tools/, src/ or scripts/ changed. Test: `tests/repo/mq-add-tree-guards.test.ts`.
