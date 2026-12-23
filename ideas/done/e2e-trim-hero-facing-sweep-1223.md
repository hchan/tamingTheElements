---
status: done
priority: high
added: 2026-12-23
---

# Trim slowest e2e spec hero-facing-sweep.spec.ts for the 30-min target

## Problem

tools/ci/e2e-durations.json (run 1692962, raw-20261223-141947-full-68fff0) lists hero-facing-sweep.spec.ts as the slowest spec (1021 s, 25 tests; next: ability-fx 426 s, combo-anchor 396 s, headless-fixed-tick-shots 368 s, stage-hazards 274 s).

## Proposed fix

None needed. The source already has the rotation (21f278f8a: one of 5 heroes per UTC day, all under TTE_E2E_FACING_FULL or SHOT_DIR) and the 5-hero cut (63553a3c2). The 25 tests and 1021 s cannot come from the current file (at most 5 hero tests plus the sheet). ability-fx.spec.ts is also already rotated and trimmed (a998a299e, f8b92f899). The recorded durations lag the trims.

## Test

Measured on main 11da274 through the router (short lane): 2 passed in 45 s (zephra 36.5 s = one boot with big atlases, contact sheet 6.3 s). No spec change: a 20% cut of 36 s boot-bound tests would need src/boot work (owned by e2e-30min-cheaper-boot-1221), so nothing was committed.

## Outcome

Spec hero-facing-sweep.spec.ts: no change. Real cost is about 45 s per day (about 200 s in a FULL run), not 1021 s; the durations file is stale for it. Covering tests for the native-facing table: native-facing repo test and facing-resolver-all.test.ts (named in the spec header). Follow-up: restamp durations from a run that includes the rotation (idea e2e-durations-stale-after-rotation-1223).
