---
status: done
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

## Outcome

**Texture leak: real in the code, latent in the game.** Token faces are keyed by the square's size and the old size's were never removed: the new unit test counted 32 faces where 16 are drawn. `board-art.ts` now frees them when the square size changes; the pieces are repainted in the same frame. A window resize does not reach this today: the game size stays fixed (1920x1080 in the PC browser) and only the canvas is scaled.

**Found while playing, fixed:** the end card's spoken line is also written into the left panel, and at the round limit it spilled below the panel. The panel now grows to hold its caption.

Tests: `src/game/scenes/board-art.dom.test.ts` (both fixes fail without them).

**Games played** (throwaway spec, PC, 5 of 5 passed, no console errors, not committed). Player moves were real key presses and the computer moved on its own.

- Wipe-out from a new game (seed 8): round 9, player wins 7 pieces to 0. Nine contests: one fought by the sim with the computer AI and no player input, eight settled by the test hook (player wins). New game works.
- Round limit, computer ahead, 955 to 780: saved game at round 39, last rounds played, no contests. Main Menu works.
- Round limit, player ahead, 985 to 844: same way. New game works.
- Player wiped out: injected 1 against 2 save, the contest given up through the pause menu. Main Menu works.
- Draw at round 40, 50 against 50: injected save. Main Menu works.

Each end: right winner and reason, save cleared, card and textures unchanged at 900x600 and 1920x1080.

Screenshots: `.scratch/shots/board-full-game-end/` (`end-wipe.png`, `end-cap-computer.png`, `end-cap-player.png`), gitignored in the builder worktree.

Not tried: a contest won by hand input, a real gamepad, a whole game to the round limit from its first move. Seen, not changed: the side key says "Player one/two" (as the concede and power-point lines do) while the end card says "You" and "The computer".
