---
status: done
added: 2026-12-01
---

# test-pyramid-e2e-dupes-1201

## Problem

Four e2e tests re-checked logic that unit/dom tests already pin.

## Done

Deleted: idle-aura "air strikes obey the flash budget" (idle-aura.test.ts StrikeBudget tests), tester-mode "cheat options are never persisted" (session.test.ts "never persists", plus the reload check in "is off by default..."), first-run-hint "gone the moment a super cut-in starts" (first-run-hint-card.dom.test.ts), stage-hazards "the hazard warning pulses" (hazard-view.test.ts; the reduced-motion e2e stays). Floors in tests/repo/fixtures/e2e-raw-waits.json lowered: idle-aura 22 to 20, stage-hazards 14 to 13, tester-mode 80 to 78.

## Test

Each covering test was shown red by breaking the logic, then reverted: StrikeBudget gap and window set to 1 (2 failures); TesterSession persist writing the tab storage (1 failure); hazardWarnAlpha blink removed (1 failure); super-cut listener not added in firstRunHint (2 failures).
