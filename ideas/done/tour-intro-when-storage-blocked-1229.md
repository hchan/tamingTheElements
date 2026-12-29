---
status: done
added: 2026-12-29
priority: low
sim: no
class: bug
---
# The team picker promises a save that blocked storage cannot keep.

Leftovers from [world-tour-when-storage-fails-1229](world-tour-when-storage-fails-1229.md). With storage blocked, the World
Tour team picker read "Your run is saved in this browser." and the next card said it was not saved.

## Files
- `src/ui/screens/tour.ts`
- `src/game/app/tour-save-note.ts`
- `src/ui/screens/settings-sections.ts`
- `src/game/app/board-menu-option.ts`
- `src/game/app/arcade-versus.ts`

## Outcome
The sentence about saving is left out when the browser blocks storage, and on the picker once a run has been refused. Two
other lines did the same and now follow suit: Settings no longer says the things outside the export "stay on this device"
when storage is blocked, and the Board toggle says "Your game resumes", not "Your saved game resumes", for a game only the
page holds. Tests: `src/game/app/tour-storage-fails-1229.dom.test.ts`, `src/ui/screens/settings-export.dom.test.ts`,
`src/game/app/arcade-versus-truth.dom.test.ts`.

Left as they are:
- A Ladder or Daily result refused and left at the knockout is not reported. The Challenges card then shows what is stored
  (the old rung, "No result yet today."), the same as after leaving a normal result card, and nothing says it was saved.
  Survival reads its best from the same kind of store. The main menu shows none of the three.
- Storage that is only full is not known until a write is refused, so a first visit still shows the sentence.
- "Record Versus playtests (kept on this device only)" says recordings are not sent anywhere; a refused replay has its own
  notice.
- Help says a Board game "is kept" on leaving: true while the page is open.

No browser run: a screenshot of the three changed lines with storage blocked is still owed.
