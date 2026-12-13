---
status: done
added: 2026-12-13
priority: medium
---

# Board destroy leaks the live regions

`Board.create` registered its cleanup only on `shutdown`, but every exit from the Board goes through `game.destroy(true)`, which sends `destroy` and never `shutdown`. So `Board.shutdown()` never ran: `#liveRegion` and `#liveRegionAssertive` stayed in `document.body` (duplicated on the next Board open) and `__TTE__.board` was not deleted.

Fixed: one named teardown registered for both events (as Hud.ts does) that removes both listeners and runs `shutdown()` once. Tests in `src/game/scenes/board-scene.dom.test.ts`; the mock scene also gained the `game.events` stub its `blur` listener needs.
