---
status: done
sim: no
size: S
added: 2026-12-08
---

# slot-label-boost-max-const

`Math.min(1.8, phoneBoost(this.scene))` appears three times in src/game/hud (action-bar-slot-art.ts twice, action-bar-view.ts once). Add `SLOT_LABEL_BOOST_MAX = 1.8` to the pure module action-bar-layout.ts, pin it in action-bar-layout.test.ts, and use `phoneBoost(this.scene, SLOT_LABEL_BOOST_MAX)` at all three sites.
