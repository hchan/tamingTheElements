---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# The Board can be played from start to end with only a keyboard, and the keyboard is never lost or hidden

## Goal

Walk a Board game by keyboard only: entering from the Versus form, Tab and Shift+Tab, arrows and Enter or Space with focus on a
button or on nothing, choosing a piece, the contest card, a fight and the return, the computer's turn, leaving, the end card and
a new game. Fix the faults a player can reach.

## Acceptance

Each fault fixed has a test that fails before its fix. A clean result is valid.

## Files

- `src/game/app/board-controller.ts`
- `src/game/app/board-frame.ts`
- `src/game/app/board-keys.ts`
- `src/game/app/board-lines.ts`
- `src/game/scenes/Board.ts`
- `src/game/scenes/board-scene-testkit.ts`
- `src/game/scenes/board-scene-keyboard.dom.test.ts`
- `src/game/scenes/board-scene.dom.test.ts`
- `src/game/scenes/board-scene-end.dom.test.ts`

## Outcome

Five faults fixed, each found by reading and then shown failing in `src/game/scenes/board-scene-keyboard.dom.test.ts` (or the
updated new-game test in `src/game/scenes/board-scene-end.dom.test.ts`):

- Tab once focused the full screen button; Enter or Space then pressed it and also acted on the board. Enter and Space are now
  the button's alone, and any Board key puts the focus back on the board (Tab has no other stop to leave by).
- That button stayed focused into a fight, where Space and Enter attack. The Board now drops the focus as it sleeps.
- Letting a chosen hero go with Escape or B was silent and the caption kept "selected". It now says "<Hero> no longer selected.".
- A new game started from the Versus form said nothing. It now says "New game. Your turn.".
- The same action twice within 6 s was silent the second time (choose, let go, choose). Only the cursor's square line is now
  dropped as already heard.

Fine as they were: held Enter and Escape act once; the press that closes a result card does nothing else; Escape drops the
selection or the give-up question before it leaves; the end card takes Enter and Escape; input is dropped on the computer's turn.

Not run in a browser. A screen reader in browse mode may keep the arrow keys for itself (same as the fight). Follow-up:
[fight-focused-button-keys-1228](../brainstorm/fight-focused-button-keys-1228.md).
