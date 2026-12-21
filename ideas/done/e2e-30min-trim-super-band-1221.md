---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Trim tests/e2e/super-band.spec.ts wall time

Owner's top priority is a full e2e run of 30 min or less. Cut the wall time of tests/e2e/super-band.spec.ts (last recorded 139 s, stale) by at least 30% without losing coverage of product behaviour that has no unit test: fewer round trips, merged arena boots, sampled cases, screenshots only when SHOT_DIR is set.

## Outcome

Before (clean fb927a8, job raw-20261221-150610-short-b2c600, PC load avg 8.1): 117.2 + 47.5 + 25.1 = 189.8 s summed test time (202 s Playwright wall). After (950bc4f, job raw-20261221-152844-short-556dd8, PC load avg 7.4): 57.7 + 22.6 + 14.2 = 94.5 s, a 50% cut. Changes: stride of 3 ticks per sampled frame pair outside the zoom peak (single ticks through it so the shot tick is still hit), the Air title loop moved into one in-page evaluate, screenshots only when SHOT_DIR is set. typecheck exit 0, eslint exit 0. A first try with stride 3 everywhere missed the peak shot tick and was reverted (job raw-20261221-151736-short-08d86a).
