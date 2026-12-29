---
status: done
added: 2026-12-29
priority: low
sim: no
class: bug
---
# See the changed saving words in a real browser.

The lines changed by [rare-save-messages-seen-1228](rare-save-messages-seen-1228.md) and
[tour-intro-when-storage-blocked-1229](tour-intro-when-storage-blocked-1229.md) had DOM tests only. A temporary browser spec
asserted the words and took pictures at 1280x720 and 1920x1080 on the PC.

## Files
- `src/game/app/flow-results.ts`
- `src/game/app/tour-save-note.ts`
- `src/ui/screens/settings-sections.ts`
- `src/game/app/board-menu-option.ts`

## Outcome
No fault found in what was seen, so no code changed.

- Results screen in tester mode: nothing says "written to" above "Could not save progress", or after the Retry; the next
  fights name the real save, then the throwaway slot. Test: `src/game/app/flow-results.dom.test.ts`.
- World Tour team picker: the short intro with storage blocked, the full one with normal storage, not clipped and no gap at
  1920x1080. At 1280x720 the picker shows no intro at all, by design (`src/ui/styles/main/15-picker-720p.css` hides it on
  windows 820px tall or less). Test: `src/game/app/tour-storage-fails-1229.dom.test.ts`.
- Board toggle with writes refused: "Your game resumes (Normal AI)" fits on one line. Test:
  `src/game/app/arcade-versus-truth.dom.test.ts`.
- Settings export note with normal storage: reads and fits, device sentence included. Test:
  `src/ui/screens/settings-export.dom.test.ts`.

- Settings export note with storage blocked: it ends at "gamepad buttons and deadzone.", without the device sentence, and
  fits. The main menu, Help, Versus, World Tour and Settings opened with storage blocked and logged no console error.

The temporary spec ran on uncommitted snapshots and was then deleted.
