---
status: idea
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# Practice opened from the main menu goes back to the main menu

Walked the first half hour with empty storage (menu, Practice, first Versus fight, a loss, first World Tour, Bonus Stage, Online
with nobody there, first replay, first Settings change) for dead ends and misleading steps.

## Files

- src/ui/keyboard.ts
- src/ui/router.ts
- src/game/app/tutorial.ts
- src/game/app/tutorial-return.dom.test.ts

## Outcome

One fault fixed. A new player who followed "New here? Practice teaches the moves." and pressed Skip practice, Escape or the done
card's button landed on Help, a screen they had never opened. All three now go to the main menu and the button reads "Back to
Main Menu". Help still returns to Help, and so does a typed address on a fresh page. Test, seen failing first:
`src/game/app/tutorial-return.dom.test.ts`. Read from the code and not photographed in a browser.

Recorded, not changed: the replay list labels entries in sim ticks (`src/game/app/replay-viewer.ts:88`); the replay viewer's empty
line does not say that recording is off until ticked in Settings (`src/game/app/replay-viewer.ts:109`).
