---
status: done
added: 2026-12-02
---

# Nightly fix loop reruns the important set

## Problem

The nightly fix loop's collateral confirming run re-ran the whole e2e suite; the owner wants the nightly cut to about 2 h.

## Proposed fix

`fullRun` in tools/ci/nightly-fix-attempt.ts submits `run --full --pc-detach -- <important specs>` (importantFiles from e2e-nightly-set.ts). `TTE_NIGHTLY_FIX_FULL=1` restores the whole suite. The PASS line says `important set (N files)` or `full suite`.

## Test

tests/repo/nightly-fix-important-set.test.ts.
