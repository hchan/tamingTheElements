---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Knocked-back marks trail behind the throw

The four speed lines of a knocked-back hero (`flung` in `src/game/fx/cc-fx-parts.ts`) are drawn on the hero's left whichever
way it is thrown, so a hero thrown left gets them in front. Make them trail behind the real movement, including a mostly
vertical throw. Drawing only: no `src/core` change.

## Outcome

- The marks now follow the hero's movement on the last tick: thrown left puts them on its right, thrown right on its left. A
  mostly vertical throw draws upright marks behind it (under the feet when thrown up, over the head when thrown down). Test:
  `src/game/fx/cc-flung-marks.test.ts`.
- Real game at 1280x720 (PC, temporary spec since removed): `.scratch/shots/knockback/knockback-thrown-right.png` and
  `.scratch/shots/knockback/knockback-thrown-left.png`. The marks are on the trailing side in both, but they are faint and
  sit under the hit burst.
- The other crowd-control overlays in the same file have no direction of travel to follow, so none changed.
