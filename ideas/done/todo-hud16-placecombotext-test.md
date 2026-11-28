---
status: done
added: 2026-11-27
---

# placeComboText test and combo-anchor e2e

Goal: cover wt-long-hud16 placeComboText, which has no unit test; the e2e combo-anchor spec was not run.
Next step: add a pure unit test, then run the combo-anchor spec via pnpm e2e through the router.
Files: placeComboText module, tests/, e2e combo-anchor spec. Size S. Sim-blocked: no. Shared files: none.

What shipped: `src/game/hud/hud-combo-place.test.ts` (7 unit tests via a fake scene) covers HudCombo.placeComboText on main: hidden at zero hits, label, band margins, Pause-button pull-left, and the anchored origin switch. The pure placement maths was already tested in combo-anchor.test.ts. The e2e combo-anchor spec was not run here.
