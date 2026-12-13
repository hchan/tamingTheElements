---
status: done
added: 2026-12-13
priority: medium
---

# Board fight failure swallowed

`Board.update` caught a rejected `runFight` (fight runner or tour-storage write) with an empty handler: no log, no line, the move vanished. Now `failFight` logs with `console.error`, emits a `board-line` ("The contest could not finish. Try the move again."), clears pending, pendingFight and the flash; `fighting` is reset by `runFight`'s finally. The fight only starts again when the player confirms the move again. Test: `src/game/scenes/board-scene.dom.test.ts` (rejecting `fightRunner`); fails on the old code (no log, no line).
