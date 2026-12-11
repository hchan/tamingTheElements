---
status: done
priority: medium
added: 2026-12-08
---

# pyramid-stage-hazards-and-sprite-sheets-down

Item 3 of test-pyramid-shift-e2e-down: hazard timing and sprite-sheet frame checks move from e2e to Node.

## Plan

- stage-hazards: timing, label, direction, chevrons and the pulse were already Node tests (`hazard.test.ts`, `hazard-view.test.ts`, `hazard-marks.test.ts`); drop the duplicate e2e assertions and the reduced-motion test, keep the four-element telegraph, strike, screenshot and SR-line smoke.
- sprite-sheets: new `src/game/assets/sheet-shipped-idle.test.ts` pins idle E and SE frames/texture of the nine rigged heroes; drop the eight per-sprite e2e tests, keep Morblass, the shipped-manifest and the fixture-sheet tests.

## Done

Break-and-revert shown red before removing e2e assertions: SE entry of DIR_OF_DIR8 -> `S` (new sheet test, 9 red); hazard label divisor 50 -> 60 (hazard-view label test red); HAZARD_WARN_TICKS 50 -> 60 (hazard data test red). All reverted. Floors lowered in e2e-raw-waits.json (sprite-sheets 25 -> 20, stage-hazards 13 -> 6); e2e-durations srcTests synced. Pre-existing reds on main in tests/repo (ideas path cite, sim chunk reach, per-file tier) are untouched.
