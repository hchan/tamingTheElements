---
status: done
added: 2026-11-30
---

# Pure test for prepOnlyFailure in nightly-fix-prep

sim: no | size: S | blocked-by: none

tests/repo/nightly-fix-prep.test.ts already pins prep outcomes through fake deps (worktree add, install retry, disk). Missing: the exported pure `prepOnlyFailure` (tools/ci/nightly-fix-prep.ts) has no direct test. Add cases for pushed, non-empty results, empty blockers, mixed blockers, and the two accepted prefixes; confirm each fails under a mutation of the predicate. No tool behaviour change.
