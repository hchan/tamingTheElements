---
status: in-progress
added: 2026-12-20
priority: high
---

# Split the longest important-tier e2e files so 4 workers finish together (e2e-30min-t3-parallel-tail-1220)

With 4 PC workers the wall time is bounded by the longest single spec file. Split the three longest important-tier files
(outside online-result*, ability-fx, stage-hazards*) into halves of about equal duration; same tier, same titles, no test removed.

- tests/e2e/sprite-sheets.spec.ts (122 s)
- tests/e2e/arcade-stage-floors.spec.ts (96 s)
- tests/e2e/arcade-tag.spec.ts (78 s)
