---
status: done
priority: low
added: 2026-12-23
---

# merge-queue checks take cpu-slot ahead of balance batches so merges do not stall ~24 min behind measurements

## Problem

A merge-queue step waited about 24 min (measured) for a cpu-slot. cpu-slot already had TTE_CPU_SLOT_PRIORITY=high but merge-queue did not set it, and high waiters had no FIFO among themselves.

## Proposed fix

merge-queue.ts, merge-queue-recent.ts and merge-queue-repo-guard.ts set TTE_CPU_SLOT_PRIORITY=high; pure `shouldDefer` in tools/ci/cpu-slot.ts orders waiters (normal yields to high up to the defer cap; high yields only to older high). No preemption, slot count unchanged.

## Test

tests/repo/cpu-slot-priority-order.test.ts

## Outcome

Done. merge-queue checks run with TTE_CPU_SLOT_PRIORITY=high; ordering is the pure `shouldDefer` in tools/ci/cpu-slot.ts, tested in tests/repo/cpu-slot-priority-order.test.ts.
