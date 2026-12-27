---
status: done
added: 2026-12-24
priority: low
class: bug
sim: no
---

# Gamepad leftovers from the all-screens check

Found by reading the code while doing `gamepad-all-screens-truth-check-1224`. None was run in a real browser.
In rough order of how soon a gamepad-only player meets them.

5. **Board** has no pad way to leave except Back twice (give up), then the end card (`src/game/scenes/Board.ts`).
7. **Join mid-fight is keyboard only** (`src/game/app/join-in-screen.ts:115`); a second pad cannot join, and the prompt names only the key. Two players can still be chosen before the fight.
11. **Typing and files.** The display name, chat, replay paste box and the file choosers need a keyboard or mouse.
12. **A pad press is not a browser user gesture**, so it may not start audio, fullscreen or a file chooser.
13. **A swap button held as a fight starts counts as a swap** (`padSwapDown` in `src/game/input/keyboard-agent.ts` starts empty).
16. **The menu keys' Player 2 pin does not follow a returning pad** (`src/ui/pad-nav.ts`, `menuPadOf`): on the two-player picker a Player 2 pad that comes back at a lower index than Player 1's is read by the menu keys. The match and the picker themselves do follow it.

## Outcome

Fixed items have a test that fails on the old main. None was tried with a real gamepad.

5. Fixed: Start leaves the Board when no hero is picked, and the game is kept
   (`src/game/scenes/board-scene-pad.dom.test.ts`).
7. Declined, low value: a second pad can be chosen before the fight.
11. Declined: typing and file choosers need a keyboard or mouse.
12. Declined, browser limit: a pad press is not a user gesture.
13. Fixed: a swap button already held at the first look is not a swap (`src/game/input/swap-press.test.ts`).
16. Fixed: the menu keys pin both pads as a match does, so Player 2's pad stays Player 2's when it returns at a lower
    index (`src/ui/pad-nav-pads.dom.test.ts`).
