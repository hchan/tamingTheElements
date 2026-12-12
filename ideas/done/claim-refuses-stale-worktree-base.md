---
status: done
priority: high
added: 2026-12-12
---

# pool:check --claim: refuse builder worktrees cut from a stale origin/main

## Problem

Builder worktrees cut from origin/main lag local main by 200+ commits (measured 2026-12-12), giving merge-queue rc 8 and duplicate work.

## Proposed fix

`pool:check --claim` measures first-parent HEAD..main against the merge queue's MAX_BASE_BEHIND; a clean strict-ancestor worktree is refused with exit 25 (`git reset --hard main`), otherwise it warns. Code: tools/ci/pool-stale-base.ts; test: tests/repo/pool-stale-base.test.ts.

## Test

tests/repo/pool-stale-base.test.ts: a clean strict-ancestor worktree behind main by more than MAX_BASE_BEHIND is refused with exit 25; a dirty one only warns.
