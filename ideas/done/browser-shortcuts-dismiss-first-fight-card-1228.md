---
status: done
added: 2026-12-28
priority: low
class: bug
---
# A browser shortcut or a right click no longer dismisses the first-fight card

Left over from `ideas/done/mouse-and-browser-keys-in-fights-1228.md` (the files were claimed elsewhere).

- In `src/game/app/first-run-hint.ts`, `isNonMoveKey` excludes lone modifier keys but not chords, so Ctrl+C or Cmd+R
  counts as a first move and the card goes. Fix: add `e.ctrlKey || e.metaKey || e.altKey` inside the `KeyboardEvent` condition
  there. Its `pointerdown` listener also takes a right click (ignore `button > 0` there too)
- A double-click on menu text selects it, which looks like a web page. A fix would be `user-select: none` on the menu
  root, set in the stylesheets under `src/ui/styles` (claimed elsewhere at the time)

## Files

- `src/game/app/first-run-hint.ts`
- `src/game/app/first-run-hint-shortcuts.dom.test.ts`

## Outcome

Ctrl, Command and Alt chords and right or middle clicks leave the card up. Test:
`src/game/app/first-run-hint-shortcuts.dom.test.ts` (seen failing without the fix). The text-selection point is dropped:
selecting menu text does no harm, and blocking it would stop players copying text.
