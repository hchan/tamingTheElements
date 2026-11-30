---
status: idea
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
