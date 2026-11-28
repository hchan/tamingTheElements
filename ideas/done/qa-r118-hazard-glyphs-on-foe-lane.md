---
status: done
added: 2026-11-27
---

# QA r118 item 4: lingering hazard glyphs sit on the foe's lane

Minor leftover from qa-r118-findings. The projectile burst no longer hides the target (checked), but in `2v2-tagA10.png` the lingering hazard glyphs sit on the foe's lane after the hit and obscure it. Check whether the hazard fade ends before the next lane use, and whether the glyphs should drop their alpha on the foe's lane only. Low priority; verify with a real-game screenshot before changing anything.

What shipped: fix merged as c6e71a6fa (hazard glyphs dim under the foe).

## Screenshot result

idea-b102 (real game, PC job 20261128-080121-short-5415fb, new tests/e2e/hazard-foe-overlap.spec.ts, shots in the test output dir): good. Water TIDE and air GUST warnings with Pax standing in the lane: the lane chevrons under the fighter are dimmed and the foe reads clearly; the empty-lane shots show the full chevrons. No defect.
