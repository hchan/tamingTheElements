---
status: idea
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---
# e2e 30-min trim: tests/e2e/arcade-super.spec.ts (e2e-30min-trim-arcade-super-1222)

Cut the wall time of tests/e2e/arcade-super.spec.ts (151 s of test time in the last full PC run, 2026-12-21; measurement) by at least 15%
without losing any behavioural assertion: merge tests that boot the same scene, predicate waits instead of fixed frame waits, no redundant screenshots.
Do not touch arcade-pan, arcade-weather or tests/e2e/support/.
