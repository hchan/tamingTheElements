---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Back then Forward, or a reload, shows an empty replay viewer

## Goal

The replay on screen is there again after browser Back then Forward, and after a reload.

## Files

- src/ui/history-entry.ts
- src/ui/router.ts
- src/game/app/replay-viewer.ts
- src/game/app/replay-viewer-testkit.ts
- src/game/app/replay-kept-on-history.dom.test.ts

## Outcome

The replay handed over by "Watch replay" was held in memory and taken once. The viewer now keeps the replay it opened (from
the results, a file, pasted text, a link or the recent list) on its history entry, and draws it again from there. A new visit
to the viewer is still empty. A browser that refuses an entry that big keeps none and shows the empty viewer with its prompt.

Test: `src/game/app/replay-kept-on-history.dom.test.ts` (Back then Forward and reload failed on the old code).

Not checked: no browser run.
