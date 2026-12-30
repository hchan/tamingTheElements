---
status: done
added: 2026-12-30
priority: medium
size: medium
sim: no
class: bug
---
# A picture that never answers no longer holds the loading bar for ever

## Goal
One unanswered picture request cannot keep a fight from opening, and no fighter is ever silently invisible.

## Files
- `src/game/assets/load-picture.ts` (every `load.image` in the game goes through it)
- `src/game/assets/load-picture.dom.test.ts`
- the eight scenes and views that ask for pictures

## Outcome
Picture requests had no time limit, so one that never answered left the loading bar part-way, with only Back to menu.
A try now ends after 15 s with no sign of life from the loader; Phaser makes three, then the picture is given up. The limit
is on silence, not on the whole download, because the big pictures (up to 10 MB) take far longer on a slow line. Preload
then asks once more, as before, so the worst case is about 90 s. A missing fighter picture shows the existing
"A fighter did not load" screen; other art shows the existing "Some pictures did not load" notice; a lost pose sheet leaves
the fighter on the walk-cycle art.
Test: `src/game/assets/load-picture.dom.test.ts` (failed before the change).
