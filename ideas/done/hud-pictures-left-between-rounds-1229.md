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

`src/game/views/pose-ghosts.ts`, `src/game/views/projectile-view.ts`, `src/game/views/character-view.ts` and their tests.

## Outcome

Three faults, each with a test that failed on the old code:

- A shot fading out in the image a mirrored KO fall had used was drawn mirrored (`src/game/views/pose-ghosts.test.ts`).
- A projectile view reused after an Abyssal Pull kept its draw depth of 400, over the Super dim and cut-in
  (`src/game/views/projectile-view.test.ts`).
- A hero tagged out or knocked out while faded flashed white on its return (`src/game/views/character-view.test.ts`).

Read and found clean: the Hud scene's per-frame paths; the action bar and its art, status chips, foe tray, assist
indicator, magic orbs, tag view, swap notice and swap feedback, luminance chip, gem buff chip, gem taken line, bench
support markers, buffs, the top HUD, life rows, numbers, combo and round view; assist stage, entity view pool, arena
draw, pose layer, crowd-control tint, depth states, pose effects and frost rim. FoeTray and AssistIndicator are not
destroyed with the Hud scene, but a Hud instance serves one match only.

Not seen in a real browser (unit tests only). Unproven and left as they are: a hero still faded when a round resets
without ever leaving the stage would get the same white flash; the health bar trail frozen at tag-out might replay on
tag-in; the regen words if high contrast changes during a match; the round result view and the trap and bench support
feeds were only partly read.
