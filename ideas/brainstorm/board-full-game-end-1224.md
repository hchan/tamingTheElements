---
status: idea
added: 2026-12-24
priority: medium
sim: no
size: S
---

# board-full-game-end-1224

Goal: (1) check the report that a window resize leaves old Board token textures in Phaser's texture manager, and fix it if real; (2) play whole Board games in a browser to a wipe-out and to the round limit and check the end card, New game, Main Menu, the save and a resize (never tried: board-full-game-playthrough-1224).

Files: `src/game/scenes/board-art.ts` and its test; `src/game/app/board-end-card.ts`, `board-save.ts` only if a bug is found there.

Test: a unit test for `board-art.ts`; the browser play uses a throwaway spec that is not committed.

Acceptance: each of the two checks is reported as seen or not reproduced, with screenshots of both end cards.
