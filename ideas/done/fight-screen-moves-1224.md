---
status: done
added: 2026-12-24
priority: medium
class: qa
size: M
sim: no
---

# fight-screen-moves-1224

Goal, part 1: every arena screen shows a working arena, exactly one canvas and no leftover overlay, card or dialog when it is reached from another arena screen in the same tab (Versus, World Tour, Training, lessons and drills, Challenges, Replay Viewer, Board clash, old story fight).

Lead (seen once, not investigated): changing the hash from an old story fight straight to `#training` showed no training arena; a fresh load of `#training` did.

Goal, part 2: apply the two-player round card line spacing rule to one player (`round-card-fourth-line-one-player-1224`), only if the two-player branch is on main.

## Outcome

No game fault found, so no game code changed for part 1. Filed as `class: bug`, closed as `class: qa` (a check).

Lead: straight after the hash change from the old story fight to `#training` the old arena was still up and ticking, because the router had not run yet. Once the route had mounted, Training showed its arena. A check made at once after the hash change sees the old screen; that is the likely cause of the first sighting (the original spec was not at hand).

Moves checked in real-game runs on the PC, each with one canvas on arena screens and no canvas, pause overlay, lesson card or dialog elsewhere:

- old story fight to Training, to the Versus picker, to a Versus fight; pause Quit to menu, then World Tour; tour fight to Training
- Training to lesson to hero drill to World Tour to Daily Challenge; browser Back and Forward across them
- Board clash from Training and back; Replay Viewer to lesson and browser Back; Escape off the Board, then Training
- Escape off a lesson, then a drill; browser Back with the pause dialog open; pause Quit from a tour fight, then a lesson
- leaving before the arena has loaded: Fight and leave in one task, leave during loading, three hash changes at once, Back then Forward, Fight then Back (no listeners left on the main menu)

Pictures (worktree of this branch): `.scratch/shots/fight-screen-moves/03-story-to-training.png`, `.scratch/shots/fight-screen-moves/08-quit-then-tour-fight.png`, `.scratch/shots/fight-screen-moves/32-training-to-board.png`, `.scratch/shots/fight-screen-moves/45-back-with-pause-open.png`. The moves were driven by a temporary spec, `tests/e2e/zz-tmp-moves.spec.ts` (in this branch's history, removed).

Part 2: line spacing 0 above three lines now applies to one player too, test in `src/game/hud/round-result-view.test.ts`. Its picture is still owed, so `round-card-fourth-line-one-player-1224` stays open.
