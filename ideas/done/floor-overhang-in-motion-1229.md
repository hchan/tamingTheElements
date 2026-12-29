---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# The view below the arena while things move

## Goal

Look at the floor under the arena (`ideas/done/arena-floor-strip-zoomed-out-1229.md`) at the lowest zoom during a camera shake, a stage cross-fade, a lightning flash, a replay and the Void fight.

## Outcome

Faults found in the real game and fixed (view only):

- Stage cross-fade: the floor fades, but the backdrop behind it stopped at the arena's bottom edge, so a darker step showed below it. A flipped copy of each backdrop now sits under that edge. The painted floor and its mirrored copy also drew the same row twice (a bright 1 px line while fading); they no longer overlap.
- Lightning flash: the wash started at world y 0, so a strip above the arena stayed unlit. It now covers the zoomed-out view and the shake on all sides it can see.
- Void fight: its floor stopped at the arena's bottom edge (a faint step). It now runs down with the rest.

Test: `src/game/fx/terrain-floor-overhang.test.ts` and `src/game/fx/ambient-overlays-view.test.ts`.
