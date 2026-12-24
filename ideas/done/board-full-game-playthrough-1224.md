---
status: done
priority: medium
added: 2026-12-24
sim: no
size: S
---

# board-full-game-playthrough-1224

Goal: play whole Board games in a real browser before players get the Board, and list what is broken or confusing. Not yet seen in a browser: defending when the computer attacks, a fight fought to the end by hand input, gamepad control, a game that reaches its end, leaving and coming back to a saved game.

Files: a throwaway spec that is not committed; this note. Fixes become their own work after board-menu-go-live-1224 merges.

Test: none (play check); each bug found gets a failing test with its fix.

Acceptance: a ranked list of findings with screenshots, each marked seen or not reached.

## Progress 2026-12-24 (play check on 64a2ecbb2, headless Chromium on the PC)

Real Versus picker path with `?ff=boardMenu`. Real key presses for the behaviour under test; `manual=1`, `__TTE__.arena.step/stepLive` and killing the foe were used to shorten some fights; the gamepad was a fake `navigator.getGamepads`. The throwaway specs are not committed. Screenshot names are files in the builder worktree's gitignored `.scratch/shots/board-play/`, so they go when that worktree does.

### Coverage

| Area | State | Notes |
|---|---|---|
| 1. Defending | covered | The computer attacks, the Arena opens with the player as Player 1. |
| 2. Fight to its end by real keys, board after | covered | Real-key fights were all lost by the test's simple bot (keys move and deal damage). Loser removed, winner on the right square, turn passes. A player win was checked only through the test hook. Give up also works. |
| 3. Whole game to its end | partly | Nexus hold by each side, and concede. Wipe-out and round limit not reached. |
| 4. Leave and come back | covered | Plain moves, after a fight with reload, Quit to menu from a fight, navigating away during a fight. All tear down cleanly. |
| 5. Gamepad | partly | Board only, fake pad. No pad in a fight or on the result card, no real hardware. |
| 6. Rapid or odd input | partly | Mashing during the computer's turn, Escape at each stage, key held out of a fight. A key held from the board into the fight was not reached. |

### Findings, worst first (each reproduced at least twice)

Severity is a proposal. Hold go-live for 1 and 2.

1. **Blocker. Escape leaves for the main menu and the game is lost.** Select a hero, press Escape to cancel; also during the split flash before a fight. Seen (`h1-1-escape-with-selection.png`, `k2-escape-in-flash.png`). Cause: `src/game/app/arcade-versus.ts:122-126`, installed by `startBoard` at `:280`. Escape inside the fight itself correctly opens the pause menu.
2. **Blocker. One press of Backspace (pad: Select) concedes the game.** The design says confirm twice (`docs/design/archon-board.md:41`). Seen (`h1-2-one-backspace.png`, `g2-pad-select-once.png`). Cause: `src/game/app/board-keys.ts:7,11`, `board-controller.ts:63-70`.
3. **Major (Blocker together with 1). A saved game is never resumed.** Leave and start the Board again, or reload, also after a fight had saved: a new board. Seen (`f3-came-back.png`, `f5-after-reload.png`, `m2-came-back.png`). Cause: `src/game/app/board-open.ts:12` always calls `newBoardRun`; `loadBoardRun` (`board-run.ts:88`) has no caller. From the code, a fix also needs: saving after plain moves and concede (only `board-fight.ts:12` saves), and `clearBoardRun` (`board-run.ts:107`, no caller) when a game ends.
4. **Major. A key still held when the fight ends closes the result card unread and acts on the board** (holding Space selects a hero). Seen (`j1-after-auto-repeat.png`), key repeat simulated by a second key-down. Cause: `src/game/scenes/Board.ts:69-71` ignores `repeat`, `:101-103` drops held keys on sleep.
5. **Major. The key that closes "Press any key" also acts on the board:** Backspace concedes, Space selects a hero. Seen (`i1-2-after-Backspace.png`, `i3-2-after-Space.png`). Cause: `src/game/scenes/Board.ts:176-184`, the same frame's keys carry on after `hideCard`.
6. **Major. No end screen, restart or prompt.** Only the small side caption says who won; only Escape does anything useful. Seen (`d3-game-over.png`, `e2-game-over.png`). `src/game/app/board-controller.ts:42-47` only produces a line.
7. **Major for pad players. The D-pad does nothing on the Board** (left stick, A and Y work); the design lists the D-pad (`archon-board.md:37`). Seen with the fake pad (`g1-pad-board.png`). Cause: `src/game/app/board-pad-poll.ts:16` reads axes only.
8. **Minor. After a fight the caption and screen-reader line repeat "X attacks Y on earth square." and never say who won.** The card does. Seen (`a6-card.png`, `l-card.png`). Cause: `src/game/app/board-fight.ts:16`, `board-result-card.ts:61`; `Board.ts` `showCard` announces nothing.

### Smaller observations (seen once or not tested further)

- The result card closes by itself after 5 s (measured 5.05 s, `CARD_MAX_MS`), which is short for four lines.
- Nothing on screen keeps showing whose turn it is or the Nexus count; the caption says "Nexus held for 1 turn of 3" without saying whose.
- The Board toggle is unchecked again on returning to the Versus picker (may change with go-live).

## Outcome

Play check done; all eight findings are fixed on main by the go-live slices, each with tests: 1 Escape and 3 resume (`src/game/app/board-save.test.ts`, `board-open.dom.test.ts`), 2 confirm before giving up (`src/game/app/board-frame.test.ts`), 4 and 5 held and card-closing keys (`src/game/scenes/board-scene-input.dom.test.ts`), 6 end card and 8 winner named (`src/game/scenes/board-scene-end.dom.test.ts`), 7 D-pad (`src/game/app/board-pad-poll.test.ts`). The result card now stays 8 s.

Still never tried: a real gamepad, and playing a game by hand to a wipe-out or the round limit in a browser.
