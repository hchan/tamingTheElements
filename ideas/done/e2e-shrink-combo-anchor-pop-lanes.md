---
status: done
priority: medium
added: 2026-12-09
sim: no
size: M
---

# e2e-shrink-combo-anchor-pop-lanes

Parent: [test-pyramid-shift-e2e-down](../in-progress/test-pyramid-shift-e2e-down.md).

Goal: shrink tests/e2e/combo-anchor.spec.ts and tests/e2e/callout-pop-lanes.spec.ts by deleting the e2e cases the seeded unit sweeps now cover (combo cases 2, 3, 5, 8, 9; pop-lane S1, S3, S5a). Kept: combo 1, 4, 6, 7 and S4, S5b (need the real scene). Files stay.
