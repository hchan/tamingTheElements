---
status: done
added: 2026-12-29
priority: medium
class: bug
size: small
sim: no
---
# Training forgets the practice options
## Goal
Practice options left as chosen, as the hero pickers keep their choices.
## Problem
Set the Dummy, Infinite meter, Hitboxes or Input display, press Back and open Training again: all were at their defaults.
## Files
`src/game/app/training.ts`.
## Outcome
Those four are kept for as long as the tab lives. A drill, a ghost and Playback (whose recorded clip is gone) start off. Test
(failed before the fix): `src/game/app/training-keeps-options.dom.test.ts`. No browser run.
