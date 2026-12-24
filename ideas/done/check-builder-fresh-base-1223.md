---
status: done
priority: low
added: 2026-12-23
---

# check:builder refreshes the base so one PC run suffices

## Problem

While the merge queue drains, `check:builder --pc-only` exited 9 (branch N commits behind main), so one builder needed 3 PC runs for one change.

## Proposed fix

Option (a): check:builder merges main itself (clean tree only, `git merge --no-edit main`) before the stale-base refusal; a conflict aborts the merge and exits 9 naming the files; a dirty tree keeps the old refusal; `TTE_GATE_ALLOW_STALE=1` skips. Chosen over a disjoint-file rule because it never judges overlap: git does, and the PC then tests the real merged base. Code: tools/ci/check-builder-refresh.ts.

## Test

tests/repo/check-builder-refresh.test.ts (pure function, fake deps; fails on old main, the module does not exist).
