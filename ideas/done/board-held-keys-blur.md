---
status: done
added: 2026-12-13
priority: medium
---

# Board held keys survive a window blur

Board.ts kept its own held-key set, emptied only by keyup and shutdown. Phaser's game BLUR resets its keys without a keyup, so keydown ArrowRight, Alt-Tab, release elsewhere, refocus left the cursor stepping east.

Fixed: the key state moved into `src/game/app/board-held.ts` (`BoardKeys` with down, up, blur, drain); Board subscribes to `game.events` 'blur' in create() and removes it in shutdown(), as the Arena keyboard agent does with releaseAll(). Unit test in `board-held.test.ts`.
