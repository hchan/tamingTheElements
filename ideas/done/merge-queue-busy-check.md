---
status: done
added: 2026-12-01
sim: no
size: S
priority: medium
---

# merge:queue --busy replaces pgrep in coordinator ticks

## Problem

Coordinator ticks run `pgrep -fl merge-queue`. On 2026-12-01 it matched a builder's unrelated grep whose arguments contained "merge-queue", so a merge was silently skipped.

## Proposed fix



## Test

tests/repo: with the lock held --busy exits 0, without it exits 1, and a process whose arguments merely contain "merge-queue" does not change the result.
