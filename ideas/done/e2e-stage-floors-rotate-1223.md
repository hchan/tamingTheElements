---
status: done
added: 2026-12-23
priority: high
class: chore
---

# arcade-stage-floors e2e: one case per UTC day (e2e-stage-floors-rotate-1223)

tests/e2e/arcade-stage-floors.spec.ts is recorded at 173 s in tools/ci/e2e-durations.json. Run one of the four floor cases per
UTC day (deterministic from the day), every case when TTE_E2E_STAGE_FLOORS_FULL=1.

## Outcome

Picker in tests/e2e/support/stage-floor-slot.ts (`Math.floor(Date.now() / 86_400_000) % 4`; override TTE_E2E_STAGE_FLOORS_SLOT=n);
both arcade-stage-floors.spec.ts (fire, water) and arcade-stage-floors-rest.spec.ts (earth, air) register only the day's case, so
the four cases are covered in four days. `TTE_E2E_STAGE_FLOORS_FULL=1` runs all four: the weekly rest run must add this flag to
`E2E_FULL_FLAGS` (not done here, owner list). Pinned by tests/repo/e2e-stage-floors-rotate.test.ts (fails on main's specs).
Before: 173 s recorded. After (PC, default mode): the two files together ran 1 case, 16 s (job 20261223-071729-short-8cd516).
e2e ran on: PC (queue job raw-20261223-071729-short-8cd516, short lane) -> exit 0. Full mode unverified on the PC (router does not
pass env through, as in the floor-contrast rotate).
