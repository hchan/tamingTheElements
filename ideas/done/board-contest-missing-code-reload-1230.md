---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# A Board contest whose fight code does not load asks for a reload

## Goal

The Board's first contest downloads more code. When that file is gone (new deploy) or was dropped, the Board said "The contest
could not finish. Try the move again.", and trying again failed the same way every time.

## Files

- `src/game/scenes/Board.ts`
- `src/game/scenes/board-scene.dom.test.ts`

## Outcome

Test: `src/game/scenes/board-scene.dom.test.ts` (both missing-code cases failed before the change).

- The Board line is now "Part of the game did not load. Reload the page to fix it.", or the offline wording.
- Not covered: the Board has no Reload button; the player uses the browser's reload. No real browser run.
