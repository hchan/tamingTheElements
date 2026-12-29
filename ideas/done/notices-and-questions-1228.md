---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Short notices are seen once and leave when they stop being true, and a double-click does not answer a destructive question

## Goal

Find every passing notice and yes/no question outside the fight HUD and fix what a player would notice.

## Files

- `ideas/done/notices-and-questions-1228.md`
- `src/game/app/board-save.test.ts`
- `src/game/app/board-save.ts`
- `src/game/app/flow-screens.ts`
- `src/game/app/lazy-screen.test.ts`
- `src/game/app/lazy-screen.ts`
- `src/game/app/new-game-asks.dom.test.ts`
- `src/game/app/notice-banner.dom.test.ts`
- `src/game/app/notice-banner.ts`
- `src/game/app/tour-cards.dom.test.ts`
- `src/game/app/tour-cards.ts`
- `src/ui/in-page-dialog.dom.test.ts`
- `src/ui/in-page-dialog.ts`
- `src/ui/screens/guide-lazy.dom.test.ts`
- `src/ui/screens/guide-lazy.ts`
- `src/ui/screens/settings-import.dom.test.ts`
- `src/ui/screens/settings-start-over.dom.test.ts`
- `src/ui/screens/settings.dom.test.ts`
- `src/ui/screens/settings.ts`

## Outcome

Fixed, each with a test that fails on the old source file:

- A double-click on World Tour "Give up" ended the run: `src/game/app/tour-cards.dom.test.ts`.
- The second half of a double-click could answer a yes/no dialog: `src/ui/in-page-dialog.dom.test.ts`.
- The banner said a repeated notice again, kept a Reload button nothing asked for, and could not take back a notice raised
  while offline: `src/game/app/notice-banner.dom.test.ts`.
- "could not load/open" stayed after the screen opened on a later visit: `src/game/app/lazy-screen.test.ts`,
  `src/ui/screens/guide-lazy.dom.test.ts`.
- "Your Board game is not being saved" stayed after saving worked again: `src/game/app/board-save.test.ts`.
- "Your save could not be read" stayed after a new save was written: `src/game/app/new-game-asks.dom.test.ts`.
- A failed Save said so off screen: `src/ui/screens/settings.dom.test.ts`.
- "Save imported." was off screen and not read out: `src/ui/screens/settings-import.dom.test.ts`.

Not seen in a browser. A screenshot at 1280x720 should show the failed-Save line after pressing Save from the bottom of
Settings, and "Save imported." above the sticky bar after an import.

Left as they are: on the victory card the title-save warning replaces the tour-save warning when both fail; the Key
Bindings status line sits below a long table and may be off screen.
