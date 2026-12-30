---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# Back after "Watch the story" does not play the story again

## Goal

When the story ends or is skipped, the browser's Back button leads to the page before it, not into the story.

## Files

- src/game/app/flow-screens.ts
- src/game/app/flow-screens.dom.test.ts
- src/game/app/story-back.dom.test.ts

## Outcome

The end of the story pushed a new entry. Opened from Help it now steps back to that Help entry; opened by its address it takes its own entry over. Test: `src/game/app/story-back.dom.test.ts` (both cases failed on the old code).
