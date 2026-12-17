---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---
# Weak tests round 3

Replaced weak `toBeDefined`/`toBeTruthy` guards with value assertions in:
- src/game/app/board-split-flash.test.ts (exact alpha 0.8/0.4/0.5, exact rect geometry and colours)
- src/game/app/board-cursor.test.ts (confirm returns the exact move: pieceId, x, y, targetId)
- src/ui/screens/garrison.dom.test.ts (Retry shows both heroes by name, unpressed, one extra load)

Each was shown to fail against a deliberate source mutation, then reverted.

Slice 2: src/game/fx/idle-aura-reexport.test.ts: dropped the `not.toBeUndefined` guard (the `toBe` binding check covers it) and pinned the constants (72/160/6, alpha and margin values, TIER_CAPS.full, PARTS and LINES lengths). Shown to fail with MAX_SEGS_TOTAL 160 -> 161, then reverted. ambient-weather-view-state.test.ts has no weak guards left (already value assertions).
