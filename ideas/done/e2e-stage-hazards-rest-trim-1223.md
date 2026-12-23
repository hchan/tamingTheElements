---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Rotate the stage-hazards-rest e2e cases by UTC day

Owner priority: full e2e at most 30 min. tests/e2e/stage-hazards-rest.spec.ts is listed at 150 s for 3 tests (tools/ci/e2e-durations.json): each case
boots a match and steps about 400 sim ticks. The same telegraph code path runs on every stage and the first spec (stage-hazards.spec.ts) keeps its own cases, so the
three cases rotate one per UTC day (tests/e2e/support/day-subset.ts pickDaySubset). TTE_E2E_STAGE_HAZARDS_FULL=1 (or any HAZARD_OUT run) runs all three.

## Outcome

Flag: `TTE_E2E_STAGE_HAZARDS_FULL=1` (or any HAZARD_OUT run) runs all three; `TTE_E2E_STAGE_HAZARDS_DAY=<utc day>` forces a day. Picker: tests/e2e/support/day-subset.ts pickDaySubset (slots 3, one stage per UTC day; water, earth, air in turn). Assertions per case unchanged.
Measured on the PC short lane:
- Before: raw-20261223-163655-short-2fd534, 3 passed, test sum 90.4 s (15.1 + 41.4 + 33.9), job 112 s.
- After (day slot 2, air only): raw-20261223-163934-short-08e2b6, 1 passed, test 13.0 s, job 28 s.
Daily cost about 13-41 s (about 30 s average) instead of about 90 s. The tools/ci/e2e-durations.json row is left as listed (`--sync-src --write` changed nothing).
