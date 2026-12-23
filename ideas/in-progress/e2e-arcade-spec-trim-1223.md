---
status: in-progress
added: 2026-12-23
priority: high
class: e2e-trim
---

# Trim tests/e2e/arcade.spec.ts by at least 40%

goal: cut `tests/e2e/arcade.spec.ts` (117 s in nightly raw-20261223-073044-full-2322b6) by at least 40%, keeping every assertion and every title cited by known-red.json or QA-REGRESSIONS.md.
files: tests/e2e/arcade.spec.ts
test: the spec itself
acceptance: PC e2e before and after seconds recorded in the Outcome
sim: no
