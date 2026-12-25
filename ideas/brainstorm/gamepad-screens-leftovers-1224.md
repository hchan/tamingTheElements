---
status: idea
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
9. **Versus splash in World Tour** says "Press Enter, Space or tap to skip" (`src/ui/screens/tour.ts:237`); A does not skip it (it ends by itself after 1.2 s).
11. **Typing and files.** The display name, chat, replay paste box and the file choosers need a keyboard or mouse.
12. **A pad press is not a browser user gesture**, so it may not start audio, fullscreen or a file chooser.
13. **A swap button held as a fight starts counts as a swap** (`padSwapDown` in `src/game/input/keyboard-agent.ts` starts empty).
16. **The menu keys' Player 2 pin does not follow a returning pad** (`src/ui/pad-nav.ts`, `menuPadOf`): on the two-player picker a Player 2 pad that comes back at a lower index than Player 1's is read by the menu keys. The match and the picker themselves do follow it.
