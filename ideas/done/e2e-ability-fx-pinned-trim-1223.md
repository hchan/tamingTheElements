---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Cut the always-pinned ability-fx e2e tests by 30 percent

The two snag tests (SNAG-CEIL pin) and the lavax super run every day and cost about 33 s of the remaining 67 s
(ideas/done/e2e-ability-fx-rotate-1223.md). Fewer frame waits and polls, blind-step quiet ticks, no assertion changed.
Only tests/e2e/ability-fx.spec.ts. Measured with TTE_E2E_ABILITY_FX_DAY=20447 (only the 3 pinned tests run).

## Outcome

Change (tests/e2e/ability-fx.spec.ts only, assertions unchanged): start() folds the intro step and placement into one evaluate; the SNAG-CEIL test measures the canvas box once (fixed viewport), folds the cast tick and first sample tick into one blind step, and reads abilityFx and hudTextSizes in one evaluate per sample (abilityFx is async: awaited page-side); the lavax super reuses the shape-matching read for the element assertion. No src/core constant is relied on (the steps and ticks are the same as before). No booted page is shared: both snag tests and the supers need fresh cooldowns and placement, so boot reuse would change what they assert.
Measured on the PC short lane (the day env var is not forwarded to the PC, so both runs used the real UTC day 20445: 5 tests, the 3 pinned plus ishimi and rokcore):
- Before (job raw-20261223-080022-short-eb6b49, sha 6fd7475): snag lash 11.0 s, snag ceil 15.4 s, lavax 20.2 s; pinned sum 46.6 s.
- After (job raw-20261223-082558-short-c58ca7, sha a5e71bd): snag lash 7.6 s, snag ceil 10.3 s, lavax 23.3 s; pinned sum 41.2 s (-12%).
- The two snag tests together: 26.4 s to 17.9 s (-32%). Lavax is not reduced: it varied 10.5-23.3 s across three runs on a shared PC, noise larger than the change (the same-code rokcore super ranged 11.5-21.2 s). The 30% target for the whole pinned set is NOT met on these measurements.
- A first after run (job raw-20261223-081633-short-d07872) failed: abilityFx() returns a promise and was not awaited inside the object literal; fixed in the next commit.
