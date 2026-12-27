---
status: done
added: 2026-12-24
priority: low
size: S
sim: no
---

# First visit leftovers

Seen on the first-visit walk (`first-visit-truth-check-1224`), not fixed there. None is a proven fault.

1. A lesson left halfway restarts at lesson 1 and nothing says so. Escape leaves (by intent), so a player who meant to pause loses
   the progress. Resuming needs saved progress.
6. The first-run card is about 60 words for 2.5 s and then never returns. Deliberate after the "card covers the arena" reports.
7. Replay Viewer: the control bar floats over the bottom of the arena (stated intent in `02-menu-controls.css`). Check a picture
   for how much of a grounded fighter it hides.

## Outcome (2026-12-27)

1. Declined: resuming a lesson needs a new saved field for a short lesson that costs little to repeat.
6. Declined, by design: the card is short-lived after the "card covers the arena" reports, and Help carries the same controls for good.
7. Fixed: the picture showed the bar over the bottom third of a 1280x720 arena with a fighter fully behind it. The bar now uses smaller text with the heading on the buttons' row, so a 1280x720 or 1920x1080 window keeps the fighter in sight; at 640x360 (200% zoom) it still covers the bottom of the arena, less than before (`tests/repo/size-options-narrow-css.test.ts`).
