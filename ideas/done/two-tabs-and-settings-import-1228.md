---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A tab left behind no longer writes over World Tour or Ladder progress, and Settings refuses a file that is not a save

## Goal

Find and fix real faults a player would notice in two cases nobody has checked: a second tab on World Tour or the Ladder that
still holds old progress, and Settings export/import while a mode, a pause menu or a saved run exists.

## Files

- src/game/app/tour.ts
- src/game/app/tour-challenges.ts
- src/game/app/tour-save-note.ts
- src/game/app/tour-two-tabs.dom.test.ts
- src/game/platform/storage/export-import.ts
- src/game/platform/storage/export-import.test.ts

## Progress

- Two tabs, confirmed: a stale tab's Resume, Fight, fight result and New tour wrote over or deleted the other tab's run, and the
  Ladder's per-page rung memory wrote over a higher rung. Against the old code 7 of the 8 new tests fail; the eighth guards the
  blocked-storage climb.
- Settings import, one fault: any other JSON object imported as an empty save. 3 new cases fail against the old code.
- Settings import, clean: it applies without a reload, damaged and newer files are refused with a message, the write is one
  transaction, and local-only data (tour, board, volume) is kept as the screen says. Settings is a route, so no fight or pause
  menu can be up. There is no separate reset button.
- Not proven: two tabs in a real browser and a screenshot of the new note. Two tabs finishing fights at once keep the first
  result and drop the later one. The Bonus Stage guard has no test of its own.

## Outcome

A tab whose World Tour run changed elsewhere shows the stored run with a note and writes nothing over it. The Ladder climbs from
the stored rung. Settings refuses JSON that is not a save and keeps the current one. Tests:
`src/game/app/tour-two-tabs.dom.test.ts` and `src/game/platform/storage/export-import.test.ts`.
