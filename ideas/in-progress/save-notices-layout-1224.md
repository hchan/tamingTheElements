---
status: in-progress
class: bug
added: 2026-12-24
priority: medium
sim: no
---

# Save notices: keep every screen reachable, and warn where a save is silently lost

## Problem

The non-core gaps left by [saved-progress-truth-check-1224](../done/saved-progress-truth-check-1224.md). Each was confirmed in the code.

1. The storage notice banner is in the page flow, so on the Board at 1280x720 it pushes the page 39 px past the window; a second
   notice silently replaces the first.
2. The World Tour save note on the team picker sits flush left on a centred page.
3. The Board game open in two tabs is last write wins, with no warning.
4. With neither IndexedDB nor localStorage the save is kept in memory and reads as saved.
5. A `saves` record in IndexedDB that is not an object reads as empty, without trying the backups.

## Test

Listed per item when done. The layout itself needs a real browser at 1280x720.
