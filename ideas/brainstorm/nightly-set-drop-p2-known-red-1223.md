---
status: idea
priority: low
added: 2026-12-23
---

# Move P2 known-red specs out of the nightly set

## Problem

arcade-defence (67 s), arcade-trap (15 s) and perf (15 s) are P2 known-reds inside the important set, about 1.6 min. File: tools/ci/e2e-nightly-set.json, tests/repo/e2e-nightly-set.test.ts.

## Proposed fix

Set redMaxSec to 0 or exclude the three so they run in the weekly rest run. Take only if the 30-min target is still missed after full-lane-exclusive-1223 and nightly-watch-stderr-collect-1223.

## Test

The important set lists no P2 files (e2e-nightly-set.ts important shows 62 files).
