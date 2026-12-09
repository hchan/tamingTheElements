---
status: done
added: 2026-12-08
sim: no
size: S
---

# Action bar: named HUD depth constants

Replace the `setDepth(103)` and `setDepth(102)` literals in `src/game/hud/action-bar-view.ts` with `HUD_NOTICE` and `HUD_LABEL` from `./hud-depths`. Values unchanged; 98, 100 and 104 match no constant and stay.
