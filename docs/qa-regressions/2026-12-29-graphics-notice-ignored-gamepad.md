---
date: 2026-12-29
report: "With the graphics stopped notice over a fight, a gamepad could not press Reload page or Back to menu"
cause: "The menus' gamepad handling stands down during a fight, and the notice was not marked as something it should work (idea [pad-overlay-dismiss-1229](../../ideas/done/pad-overlay-dismiss-1229.md))"
test: "`src/game/boot/graphics-notice-pad.dom.test.ts`"
screenshot: "none"
---

Found by a code hunt (not owner-reported); the loss is simulated in the test, and no browser run was made.
