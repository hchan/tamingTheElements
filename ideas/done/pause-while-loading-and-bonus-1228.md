---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# A local fight left while Loading waits paused, and the World Tour Bonus Stage can be paused

## Goal

Two gaps found by reading the code. A local fight whose window loses focus (or whose tab is hidden) while Loading should start
paused. The Bonus Stage has no pause: Escape leaves for the menu at once. It should pause and resume with a fight's keys and
pad button, with the clock stopped and a clear way to leave; losing focus should pause it too.

## Files

- `src/game/app/bonus-stage-view.ts`
- `src/game/app/bonus-stage-pause.ts`
- `src/game/app/bonus-stage-view.dom.test.ts`
- `src/game/app/tour-bonus-leave.dom.test.ts`
- `src/game/app/tour.ts`
- `src/game/app/tour-keys.ts`
- `src/game/scenes/leave-window.dom.test.ts`

## Acceptance

- A local fight that mounts in a hidden or unfocused window opens the pause menu; Resume works; Online never pauses.
- Escape, Shift P and the pad's pause button pause and resume the Bonus Stage; its clock and targets hold while paused.
- Losing focus pauses it; a window that never had focus can still resume.
- "Quit to menu" leaves and the stage stays owed.

## Outcome

The Loading gap was already closed by `survival-whole-run-1228` (a fight that mounts without focus opens the pause menu), which
was not yet on main when this was read; a hidden-tab case now pins it: `src/game/scenes/leave-window.dom.test.ts` (both
mount-unfocused cases fail against the older `arena-pause.ts`).

The Bonus Stage now pauses with Escape, Shift P, the pad's pause button or lost focus, and its menu has Resume and Quit to
menu: `src/game/app/bonus-stage-view.dom.test.ts`, `src/game/app/tour-bonus-leave.dom.test.ts` (seven cases failed before the
fix). No browser run.
