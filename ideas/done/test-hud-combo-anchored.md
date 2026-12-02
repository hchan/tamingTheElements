---
status: done
added: 2026-12-02
---

# Test HudCombo ceiling, probe, published rects and cleanup

sim: no. size: S.

## Problem

`src/game/hud/hud-combo.ts` (`HudCombo`) is only covered by `src/game/hud/hud-combo-place.test.ts`, which checks `placeComboText` in band mode and three anchored cases (origin switch, tutorial avoid, band fallback). Untested: anchored screen clamping and following the anchor, `buildCeil` (chip rects, visible ceiling texts, bench chips and the tag pill), `boxes` (the test probe), `publishRects` (the TAG! slide-clear rects) and `destroy` (texts destroyed, registry key removed, placement memory reset).

## Proposed fix

Add cases to `hud-combo-place.test.ts`, reusing its fake text and scene: an anchored counter moves with its anchor and stays inside the frame; `publishRects` publishes only visible counters, using the origin-corrected box, and truncates the reused array; `buildCeil` is checked through a counter staying below a published chip rect; `destroy` destroys both texts and removes `COMBO_RECTS_KEY`. Any bug found gets a failing-first test.

## Test

`corepack pnpm exec vitest run src/game/hud/hud-combo-place.test.ts`, plus a mutation check (break `destroy` and `publishRects`, see the new cases fail, restore from the commit).
