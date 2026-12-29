---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Pooled fight pictures that keep what the last thing left on them

## Goal

A 3v3 knockout left a spare bench portrait on screen into the next round (fixed separately in
`src/game/hud/hud-portraits.ts`, not part of this idea). Look for other faults of the same kind in `src/game/hud/`,
`src/game/views/` and the scene code that drives them, and fix only those a unit test can show.

## Files

`src/game/views/pose-ghosts.ts`, `src/game/views/projectile-view.ts`, `src/game/views/character-view.ts`,
`src/game/views/pose-layer.ts`, `src/game/views/pose-layer-rounds.test.ts`, `src/game/scenes/Hud.ts`, `src/game/hud/hud-bar-painter.ts`,
`src/game/hud/bench-support-feed.ts`, `src/game/hud/bench-support-wiring.ts` and their tests, and
`tests/e2e/bench-support-real-sim.spec.ts`.

## Outcome

First pass, three faults, each with a test that failed on the old code:

- A shot fading out in the image a mirrored KO fall had used was drawn mirrored (`src/game/views/pose-ghosts.test.ts`).
- A projectile view reused after an Abyssal Pull kept its draw depth of 400, over the Super dim and cut-in
  (`src/game/views/projectile-view.test.ts`).
- A hero tagged out or knocked out while faded flashed white on its return (`src/game/views/character-view.test.ts`).

Read and found clean: the Hud scene's per-frame paths; the action bar and its art, status chips, foe tray, assist
indicator, magic orbs, tag view, swap notice and swap feedback, luminance chip, gem buff chip, gem taken line, bench
support markers, buffs, the top HUD, life rows, numbers, combo and round view; assist stage, entity view pool, arena
draw, pose layer, crowd-control tint, depth states, pose effects and frost rim. FoeTray and AssistIndicator are not
destroyed with the Hud scene, but a Hud instance serves one match only.

Second pass, the points the first one left open. Four faults, each with a test that failed on the old code:

- A hero still faded when a round ended got the white shimmer-end flash as the next one began
  (`src/game/views/pose-layer-rounds.test.ts`).
- Sudden death opened with a lost-life streak from the life each hero ended the last round with
  (`src/game/scenes/hud-left-over.dom.test.ts`).
- The bench regen words stayed on screen when high contrast came on during a fight
  (`src/game/scenes/hud-left-over.dom.test.ts`). There is no in-match switch: this needs the system's contrast setting
  to change mid-match, with no saved choice, in a match with the full life plates (reached by typed address only).
- A number on a bench chip stayed on that chip after a later tag, so it sat on another hero
  (`src/game/hud/bench-support-rounds.test.ts`, `src/game/hud/bench-support-wiring.test.ts`).

A support chord and a tag are never taken on the same tick, but a heal pulse can land on the tick of a tag, and its
number then sat on the hero who had just gone out. Numbers are now placed on the chips as drawn after the step, so a
hero who came in shows none (`src/game/hud/bench-support-rounds.test.ts`, seen failing on the old code, and
`tests/e2e/bench-support-real-sim.spec.ts`). This replaces the rule of
[support-bench-hud-swap-tick-slice](support-bench-hud-swap-tick-slice.md), which showed such a number on the chip the
hero held before the step. That spec had pressed swap 2, which tags nobody in 2v2; it now presses swap 1 and checks
who is on stage.

A knocked-out hero still drawn over the next round's hero in a hand-stepped 3v3 screenshot is not something a player
sees: 0 ms of overlap. The falling picture of the last knockout is gone about 1.3 s after it (hit-stop, then a 700 ms
fall), and the next round starts 4.2 s after it, so about 2.9 s later, measured at 60 frames a second. The fade runs on
the pose layer's animation clock: it advances by the time of each drawn frame (at most 100 ms a frame) while sim ticks
keep arriving, and stands still in a hit-stop or pause. The screenshot script stepped 311 ticks in one call, with no
frame between, so the picture had not aged. A tag leaves no such picture: the outgoing hero is hidden on the next drawn
frame. Both timings are pinned in `src/game/views/pose-layer-rounds.test.ts`.

Settled as not visible to a player:

- Health bar trail on tag-in: a benched hero's chip draws and steps its trail every frame, so nothing is frozen to
  replay.
- Low-health screen grain: the strength is set on every poll, a hero who is out or knocked out sets it to nothing
  (which hides the grain), and it is destroyed with the scene.
- Round result view: its five objects are shown or hidden every frame and laid out afresh for each new card, and a
  held match card is dropped when the next round starts.
- Trap markers, life marks, swarm ends and the trap refusal line: the drawings are cleared every frame, a label is
  hidden or rewritten with its slot, a swarm only ends during the fight or at a knockout (both more than the 36 ticks
  of its ending picture before a reset), and a waiting press is forgotten when the fight stops.

The other faults in this file were not seen in a real browser (unit tests only).
