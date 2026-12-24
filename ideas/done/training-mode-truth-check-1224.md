---
status: done
priority: medium
added: 2026-12-24
sim: no
size: S
class: bug
---

# Check that Training mode does what it says, start to finish

## Problem

Training mode has never been checked from start to finish: entering and leaving, every panel control, frame data against real ticks, drills, clips, ghost pick, input display, state left after a reset, keyboard-only use and screen-reader lines.

## Fix

Drive the real modules and the real sim, fix what is broken in the view or model layer, and report anything whose fix lies in `src/core` or another builder's files.

## Outcome

Training was checked against the real sim and page, and these were fixed; each has a test that failed first, in `src/game/app/training-truth.dom.test.ts`:

- The Counter dummy attacks back instead of raising Rock Armour.
- "Punish the counter" counts only combos begun after the dummy countered.
- Changing the Dummy row or turning a ghost on ends the drill, picking a drill turns the ghost off, and the Dummy row says when a ghost replaces it.
- The pause menu has no "Give up".
- Panel rows update in place (keyboard focus stays, status lines are announced, the tick countdown is not) and moves are named as players know them.
- Reset and other restarts clear the combo and frame-data readouts.
- No "Team hyper" row without a partner to call.
- Escape pauses the fight instead of leaving for the main menu (`src/ui/keyboard.ts`).
- The Motion and input history lines no longer lie over the panel's lower buttons ("Record dummy" could not be clicked); checked in `tests/e2e/training-panel.spec.ts`.

Not changed: "Last move" does not report Super.
