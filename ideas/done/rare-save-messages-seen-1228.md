---
status: done
added: 2026-12-28
priority: low
sim: no
class: bug
---
# See the rare save messages in a real browser.

"Still being saved", "still not saved", "played on another save", "kept for your real save" and "turn tester mode off" had
DOM tests only. All five were brought up on the results screen (refused and held IndexedDB writes, a second tab, tester
mode) and looked at at 1280x720 and 1920x1080.

## Files
- `src/game/app/flow-results.ts`
- `src/game/app/flow-screens.ts`
- `src/game/app/flow-ctx.ts`

## Outcome
The messages read well, fit both sizes and cover no control. One fault, fixed: the tester line said "this result was written
to ..." above "Could not save progress", and after a changed tester option it named the slot of the mode now, not the one the
result went to. It now says where the result was written, and nothing when the save was refused. Test:
`src/game/app/flow-results.dom.test.ts`.

Seen and left as it is:
- "Turn tester mode off, then retry" could not be reached by hand: every tester option change on the results screen draws the
  page again. It showed only with that redraw blocked by the test.
- A fight that did not save is held in page memory, so a reload or a closed tab loses it. Only "kept for your real save" says so.
- While a Retry is in flight the disabled button gives up keyboard focus; it is put back when the answer comes.
- These messages are on the old story results screen, which no menu links to.
