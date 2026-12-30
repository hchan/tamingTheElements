---
status: done
added: 2026-12-29
priority: medium
class: bug
---

# Hints keep naming pad buttons after the player is back at the keyboard

Problem: after one gamepad press, the first-fight card, the World Tour stage card, the story's Skip and page line and the Board result card named pad buttons for the rest of the page's life, also to a player back on the keyboard.

## Outcome

They follow what was played with last (`padInHand`). The story and the Board hold the pad, so they note its presses themselves, and the story rewords on each key or button. Tests: `src/game/app/hint-last-device.dom.test.ts`, `src/game/scenes/cinematic-pad.dom.test.ts`, `src/game/scenes/board-scene-pad.dom.test.ts`.
