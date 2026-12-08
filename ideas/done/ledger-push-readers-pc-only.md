---
status: done
added: 2026-12-01
---

# Push/fix readers count only PC gate rows (Mac rows regression from gate-ledger-mac-rows)

## Problem

Since 5d6bd33 (gate-ledger-mac-rows) Mac gate:commit runs append rows with machine 'mac' to pc-runs.jsonl. `pcGateRedBlockers` (nightly-pc-gate.ts) treated a Mac red as a PC red (blocking the push with no PC green overnight) and let a Mac green clear a PC red; `openGateReds` (nightly-fix-gate-reds.ts) turned Mac reds into fix items.

## Proposed fix (done)

Both readers count only rows with machine 'pc' or no machine field (legacy rows). `PushBlockRow` gained an optional `machine`; nightly-push.ts passes PcRun rows unchanged.

## Test

tests/repo/nightly-push-gate-red.test.ts and nightly-fix-gate-reds.test.ts: a Mac red gives no blocker, a Mac green does not clear a PC red, a Mac red is not a fix item, a row without machine still counts. Both new tests fail with the readers reverted.
