---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Trim tests/e2e/super-band.spec.ts wall time

Owner's top priority is a full e2e run of 30 min or less. Cut the wall time of tests/e2e/super-band.spec.ts (last recorded 139 s, stale) by at least 30% without losing coverage of product behaviour that has no unit test: fewer round trips, merged arena boots, sampled cases, screenshots only when SHOT_DIR is set.
