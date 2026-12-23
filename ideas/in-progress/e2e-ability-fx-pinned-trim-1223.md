---
status: in-progress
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
