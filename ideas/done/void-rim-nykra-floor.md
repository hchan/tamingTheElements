---
status: done
added: 2026-11-29
sim: no
size: S
---

# Verify the Void floor rim fires for Nykra on the Void arena

From visual-evidence-1129 open item 1. floor-rim.ts keys Nykra's lavender rim on floorElement 'void', but Arena.ts:421 sets the floor from firstBackdropElement(stage, heroElement), which returns 'void' only for a void hero; Nykra is water, so the rim likely never fires vs the Void boss. Test first in src/game/scenes/arena-logic.test.ts; if red, add a pure rimFloorElement(stage, heroElement, voidFight) in arena-logic.ts and use it only for setFloorElement in Arena.ts (465 L). Keep firstBackdropElement and syncArcadeBg unchanged (the Void boss keeps its own backdrop). Check what else reads the floor element before changing it.
Files: arena-logic.ts, arena-logic.test.ts, Arena.ts. Acceptance: unit test plus one real-game screenshot of Nykra vs the Void boss showing the rim.

Done: fix 2605dee6e (voidFight arg to firstBackdropElement); proof tests/e2e/nykra-void-rim.spec.ts (arena.floorElement() state plus shot).
