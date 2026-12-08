---
status: idea
added: 2026-12-01
sim: no
size: S
priority: medium
---

# merge:queue --busy replaces pgrep in coordinator ticks

## Problem

Coordinator ticks run `pgrep -fl merge-queue`. On 2026-12-01 it matched a builder's unrelated grep whose arguments contained "merge-queue", so a merge was silently skipped.

## Proposed fix

blocked-by: after-0200-push (merge-queue* files are frozen until after the 02:00 push). Add `pnpm merge:queue --busy`: exit 0 when the merge lock is held, 1 otherwise, one line of output at most. Point the tick prompts and docs (coordinator-loop rules, docs/OPTIMISTIC-CI.md) at it and drop the pgrep.

## Test

tests/repo: with the lock held --busy exits 0, without it exits 1, and a process whose arguments merely contain "merge-queue" does not change the result.
