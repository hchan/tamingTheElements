---
status: idea
priority: medium
added: 2026-12-12
sim: no
size: S
---

# board-split-flash-cue

Goal: archon-board-layer slice E "split flash": a short attacker/defender split flash (band colour, about 400 ms) on the Board scene when a contest starts, before the headless fight result; pure frame model in board-split-flash.ts (rects and alpha per elapsed ms, static single frame under reduced motion), Board.ts draws it.

Files: src/game/app/board-split-flash.ts (new), src/game/app/board-split-flash.test.ts (new), src/game/scenes/Board.ts

Test: unit test of the pure model (alpha curve ends at 0, two halves cover the board width, reduced motion gives one static frame); existing board dom tests stay green.

Acceptance: gate:fast green; Board.ts stays under 250 lines; no src/core import beyond types already used; dark behind ?ff=boardDemo as today.
