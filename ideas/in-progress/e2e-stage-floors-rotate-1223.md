---
status: in-progress
added: 2026-12-23
priority: high
class: chore
---

# arcade-stage-floors e2e: one case per UTC day (e2e-stage-floors-rotate-1223)

tests/e2e/arcade-stage-floors.spec.ts is recorded at 173 s in tools/ci/e2e-durations.json. Run one of the four floor cases per
UTC day (deterministic from the day), every case when TTE_E2E_STAGE_FLOORS_FULL=1.
