---
status: done
added: 2026-12-30
priority: low
sim: no
class: bug
---
# The Board kept stale reload advice after the connection changed

When a contest failed because the fight code did not load, the Board chose the offline or reload advice once, so its
caption went on saying it after the connection returned or dropped.

## Outcome

While that line is still the caption, a connection change rewords it and says it again; a newer line is left alone.
The line was already announced to screen readers. Test: `src/game/scenes/board-reload-line.dom.test.ts`. Not checked in a real browser.
