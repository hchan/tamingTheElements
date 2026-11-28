---
status: idea
added: 2026-11-28
priority: medium
sim: no
size: S
---

# launch-cap-measure-load-delta

**Goal:** Measure the per-builder load1 delta (before and after launch, 5+ launches) and raise the launch cap above 28 if small.

**Why:** Builders' typecheck, eslint and vitest bursts are the real load; the cap may be too conservative.

**Acceptance:** Measurements (labelled as such) are recorded in the idea; cap constant changed in one place if justified, test imports it.
