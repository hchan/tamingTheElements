---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Browser shortcuts are left alone by the hero picker's team rows and the action bar buttons

## Goal

Find keydown handlers, outside Key Bindings, that act on or block a key while Ctrl, Command or Alt is held.

## Outcome

Two faults fixed. On a team row of the hero picker, Alt+Left or Cmd+Left (Back) changed the assist, and
Ctrl+Shift+Delete or Cmd+Backspace removed the hero; all were blocked from the browser. On a focused action bar button,
Command, Control or Alt with Enter or Space used the action. A held action is still let go if a modifier is down at
release. Tests, seen failing first (12 of 14 cases; the other two are controls):
`src/ui/screens/team-stack-chords.dom.test.ts`, `src/game/app/touch-controls-chords.dom.test.ts`.

Game keys are unchanged: Control, Command and Alt cannot be bound.

Left as they are (no browser shortcut known to be lost): Control+Space on a focused menu link, a modified Enter or Space
on the World Tour splash and on a Garrison row, Control+Tab inside the pause dialog and other dialogs.

No browser run.

## Files

- `ideas/done/browser-shortcut-handlers-1229.md`
- `src/ui/screens/team-stack.ts`
- `src/ui/screens/team-stack-chords.dom.test.ts`
- `src/game/app/touch-controls.ts`
- `src/game/app/touch-controls-chords.dom.test.ts`
