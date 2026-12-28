---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Menus ignore a drifting gamepad stick and the Bonus Stage result waits for a gamepad too

## Goal

Two gamepad gaps.

1. The stick deadzone in Settings applies in fights but not in the menus, so a worn stick moves the menu focus by itself however the player sets it.
2. Mashing a gamepad button as a Bonus Stage ends can answer its result card before the player sees it (the keyboard already waits).

## Files

- `src/ui/pad-nav.ts`
- `src/ui/screens/pick-input.ts`
- `src/game/app/join-in-pad.ts`
- `src/game/platform/input/pad-bindings.ts`
- `src/game/app/tour-bonus.ts`
- `src/ui/pad-nav-deadzone.dom.test.ts`
- `src/game/app/join-in-pad.dom.test.ts`
- `src/game/app/tour-bonus-settle.dom.test.ts`

## Progress

- 2026-12-28: filed.
- 2026-12-28: both gaps confirmed by tests that failed, then fixed.

## Outcome

- Deadzone: the main menus, the two-player hero picker and the join-in picker counted the stick past a fixed 0.6 whatever Settings said. They now use the wider of 0.6 and the player's deadzone, read on every poll. The default and lower settings behave as before. Tests: `src/ui/pad-nav-deadzone.dom.test.ts` and `src/game/app/join-in-pad.dom.test.ts`.
- Bonus Stage result: mashed A pressed Continue, and mashed B left for the menu. The menus now announce a gamepad press on the focused control first, and the result card refuses it until the keys and pad buttons have rested half a second. A stick does not count, so a drifting one cannot hold the card. Test: `src/game/app/tour-bonus-settle.dom.test.ts`.
- Six of the new cases failed before the fix.
- Left alone: the Board cursor keeps its own fixed 0.5 dead zone (`src/game/app/board-cursor.ts`), so it does not follow the setting either.
- Not proven: no real gamepad was tried, and no browser run.
