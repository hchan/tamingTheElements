---
status: done
class: bug
added: 2026-12-19
priority: high
---

# Hotbar key labels ascend left to right

Source: owner report 2026-12-19 (screenshot): the Arcade action bar read 1, 2, C, 9, 0, 8, 4, 7, 6, 5, 3, -, =, ` left to right. Ticket: qa-hud-hotbar-order-check.

## Outcome

Fixed by reordering the visual slots only (`keyOrder` in `src/game/hud/action-bar.ts`, applied to the Arcade bar in `buildSlots`); no key binding, touch control, hint text or `src/core` file changed. The bar now reads 1, 2, C, 3 (Trap), 4 (Weather), 5 (Super), 6 (Guard), 7 (Dash), 8 (Charge), 9 and 0 (Tag boxes), -, =, `. The Classic bar order is unchanged.

- Test: `src/game/hud/action-bar-key-order.dom.test.ts` renders the slots through the real key-label drawing and asserts the labels ascend (1v1 and a third Tag box, dressed and plain). On old main all 4 cases fail; with the fix all 4 pass.
- Screenshots (real game, headless, PC router), `.scratch/shots/`: `before-1280-1v1.png`, `before-1280-2v2.png`, `before-1920-1v1.png`, `before-1920-2v2.png` and the matching `after-*` files, taken by `tests/e2e/hud-hotbar-key-order-shots.spec.ts` (long gate: visual, set `SHOT_DIR`/`SHOT_TAG`). Both layouts are 1280 and 1920 wide; the bar is one row in both 1v1 and 2v2.
- Note: the owner screenshot's bar had Snag as C; the demo hero has no Snag, so no C box shows in these shots (the DOM test covers it).
