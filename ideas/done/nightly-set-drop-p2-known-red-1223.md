---
status: done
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

## Outcome

Test: tests/repo/e2e-nightly-set.test.ts ("pulls no P2 known-red spec into the important set"). tools/ci/e2e-nightly-set.json redMaxSec 120 -> 0, so open P2 known-reds no longer join the important set. arcade-trap and perf known-red records retired (6 of 6 clean). arcade-defence (open, 1 clean of 6) and arcade-trap now run in the weekly rest run; perf.spec.ts stays because its "menu loads without Phaser" test is a P0 title override. Estimated saving about 64 s per full run (arcade-defence 49 s + arcade-trap 15 s from tools/ci/e2e-durations.json; estimate, not measured). online-result is P0 so unaffected.
