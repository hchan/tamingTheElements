---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
size: M
---

# Keyboard players keep their place on Objectives, and Escape works on the World Tour side cards

## Findings

A keyboard-only walk of World Tour (with Daily, Ladder and Survival), Board, the Training panel and Objectives, by reading
the screens and driving Objectives and World Tour in happy-dom. No browser run.

- Objectives: Retry removed itself and left focus on the page body. A failed "Begin next chapter" did the same in a browser,
  because the button is disabled while saving.
- World Tour: Escape on the Challenges card went to the main menu, past its own Back button.
- World Tour: Escape did nothing on the error page of a fight that could not start.
- Online lobby on a version mismatch: the list view alone hides a focused Host button, but every mismatch path in the screen
  then removes the whole list in the same turn and moves to Reload or a new match, so nothing was changed there.

## Files

- `src/ui/screens/objectives.ts`
- `src/ui/screens/objectives-focus.dom.test.ts`
- `src/game/app/tour-keys.ts`
- `src/game/app/tour.ts`
- `src/game/app/tour-keyboard.dom.test.ts`

## Outcome

Retry keeps focus on the heading, or on the new Retry when the load fails again. A failed chapter save gives focus back to
the button. Escape on the Challenges card does what Back does (a held key stops there), and Escape leaves a fight that could
not start. Tests: `src/ui/screens/objectives-focus.dom.test.ts`, `src/game/app/tour-keyboard.dom.test.ts`.
