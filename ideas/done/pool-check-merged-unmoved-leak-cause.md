---
status: done
added: 2026-11-30
sim: no
size: S
---

# pool-check-merged-unmoved-leak-cause

## Goal

Confirm why cpu-slot-cancel-queued-gate-on-queue appeared in `pool:check --next` as launchable after its merge. The assumed cause (a 400-subject git log window) is unconfirmed. Reproduce with a test on the pre-fix logic, then confirm the fix in [pool-next-flags-merged-but-unmoved](../done/pool-next-flags-merged-but-unmoved.md) covers that cause.

## Files

tools/ci/pool-check.ts and its test.

## Acceptance

A test reproducing the leak fails on the pre-fix logic and passes now, or the report states the real cause with evidence. `gate:fast` green.

## Findings (2026-11-30)

The 400-subject window was not the cause: the merge `Merge Merge cpu-slot cancels queued gate (cpu-slot-cancel-queued-gate-on-queue)` sat about 260 commits deep, and the old `shippedReason` already matches it. The leak was the `--next` ready.md path, which used `doneReason` alone; that treats an implementing merge as not done while the idea file is still in brainstorm. Fixed with `readyDoneReason` (done or `mergedUnmoved`), test in tests/repo/pool-check.test.ts (fails without it).
