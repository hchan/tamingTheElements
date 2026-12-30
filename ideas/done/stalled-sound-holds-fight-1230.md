---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---
# A sound file that never answers no longer holds the loading bar for ever

## Goal
An optional file cannot keep a fight from opening.

## Files
- `src/game/scenes/Preload.ts`
- `src/game/scenes/preload-stalled-sound.dom.test.ts`

## Outcome
The sound requests had no time limit, so one that never answered left the loading bar part-way, with only Back to menu.
Each try now ends after 15 s; Phaser makes three, then the fight opens without that sound (about 45 s at worst).
Test: `src/game/scenes/preload-stalled-sound.dom.test.ts` (failed before the change). A temporary browser probe with every
sound request held saw the bar stuck before the change and the fight open after it.

Left as is: a picture that never answers still holds the bar (Back to menu works).
