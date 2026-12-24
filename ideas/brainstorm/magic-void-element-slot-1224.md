---
status: idea
priority: low
added: 2026-12-24
sim: no
size: S
---

# magic-void-element-slot-1224

Goal: with magic on a void hero has an Element slot for Remove. `elementalSlot` in src/core/sim/view.ts returns none
(void's elemental cooldown is 0), so there is no box and a press says "No element ability for this hero" although the
sim casts Remove. Latent while void heroes are not pickable.

Files: src/core/sim/view.ts, src/game/hud/swap-notice.ts

Test: a void hero with magic on has the slot and no "No element ability" line; magic off unchanged

Acceptance: hashes unchanged
