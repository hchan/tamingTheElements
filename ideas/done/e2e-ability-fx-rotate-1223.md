---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Rotate the ability-fx e2e per-hero loops by UTC day

Owner priority SUPER HIGH: full e2e 15-30 min. tests/e2e/ability-fx.spec.ts is listed at 426 s (tools/ci/e2e-durations.json). Earlier trims:
ideas/done/e2e-30min-trim-ability-fx-1221.md (13%, kept), ideas/done/e2e-ability-fx-unit-pinned-1222.md (-35%). Now the cast and super loops
run a UTC-day quarter by default (DOM-free picker tests/e2e/support/day-subset.ts, same pattern as hero-portrait-shot.spec.ts); the snag
tests and the lavax super (the audit's graphics-fix pin) run every time. TTE_E2E_ABILITY_FX_FULL=1 or SHOT_DIR runs everything.

## Outcome

Flag: `TTE_E2E_ABILITY_FX_FULL=1` (or any SHOT_DIR run) runs every case; `TTE_E2E_ABILITY_FX_DAY=<utc day>` forces a day (debug). Not added to E2E_FULL_FLAGS (owner brief: leave it to the coordinator).
Rotating: the 3 cast tests and 3 of the 4 super tests (index i runs when utcDay % 4 === i % 4, so each runs within 4 days; 1 or 2 per day). Pinned every day: the two snag tests and the lavax super (audit graphics-fix pin). Picker: tests/e2e/support/day-subset.ts, pinned by tests/repo/e2e-day-subset.test.ts.
Measured (PC short lane, listed 426 s in e2e-durations.json is stale; the spec had already shrunk to 9 tests):
- Before: raw-20261223-072555-short-c3537b, 9 passed, job 1m24s, test sum 78.2 s.
- After (day 20445, 5 tests): raw-20261223-072853-short-0f3310, 5 passed, job 1m20s, test sum 67.5 s. Little gain: the PC was loaded for the after run (the always-on lavax super took 20.6 s vs 15.1 s) and 3 of the 9 remaining are pinned. Expected steady state on an idle PC about 40-45 s (5 tests) to 35 s (4 tests); the saving is bounded by the pinned snag/lavax tests (about 33 s).
Gate: check:pc job raw-20261223-072818-unit-67a3a0, exit 0.
