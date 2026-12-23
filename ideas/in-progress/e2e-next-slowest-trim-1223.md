---
status: in-progress
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---

# Trim tests/e2e/arcade-pan.spec.ts (next slowest after online-result)

Owner goal: full e2e at most 30 min. Nightly raw-20261223-073044-full-2322b6: arcade-pan.spec.ts summed 167.3 s over 5 tests,
the slowest spec not already being trimmed (pick table in the builder scratch). Plan: share one Arcade page across the camera
tests and merge the duplicate settles. Keep the KO punch-in test by title (tools/ci/known-red.json entry).
Acceptance: summed spec time drops 40% or more.
