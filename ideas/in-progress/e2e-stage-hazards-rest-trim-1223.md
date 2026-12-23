---
status: in-progress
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
