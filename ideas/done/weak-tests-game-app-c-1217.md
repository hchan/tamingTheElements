---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Pin weak assertions in src/game/app tests (batch c)

Pinned in ten test files under `src/game/app`: board-controller (12 targets), board-draw (itemStyle inset and outline), board-frame (12 reach squares),
board-reach (12 squares), board-split-flash (last-frame alpha 0.002), training-combo (1 hit), training-drills (goal hits 3,5,2,3),
training-live.dom (1 sampler timer), training-panel-model (dummy mode labels), tutorial-avoid.dom (card rect 100,50,200,80). Tests only.

Each file was proven by one production mutation that failed it, then reverted.

Still weak (skipped on purpose):
- src/game/app/training-combo.test.ts (damage `toBeGreaterThan(0)`, balance-sensitive 33.4375)
- src/game/app/training-live.dom.test.ts (recorded clip `length > 0`, not measured)
- src/game/app/tour.dom.test.ts (pin pulse count, map content)
- src/game/app/tutorial-steps.test.ts (title length, content)
- src/game/app/board-run.test.ts (`toBeDefined` guard on a searched contest move)
