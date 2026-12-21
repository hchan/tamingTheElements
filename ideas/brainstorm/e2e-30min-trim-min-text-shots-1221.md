---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Trim tests/e2e/min-text-shots.spec.ts wall time

Owner top priority: a full e2e run of 30 min or less. Cut the wall time of `tests/e2e/min-text-shots.spec.ts` by at least 30% (measured baseline, not the stale 120 s) without losing coverage of product behaviour that has no unit test: merge tests that boot the same page, take screenshots only when asserted or when SHOT_DIR is requested, sample one case per screen.
