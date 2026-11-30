---
status: done
added: 2026-11-30
sim: no
size: S
parent: qa-r123-leftovers
---

# Obstacle blast stun cue

Item 8 of qa-r123-leftovers: in r123 a naive attack-only bot's first shots hit a rock obstacle and stunned the player, with no clear cue. Goal: a render-only cue when a projectile or blast hits terrain (impact puff or flash, reduced motion honoured), from existing sim events in `src/game/fx`. No src/core, golden or sim change.

## Result (2026-11-30, checked on main 39f126a2d): cue already exists, closed, no build

The sim emits `projectileBlocked {x, y}` when a shot ends on a rock (`src/core/sim/systems/arcade/terrain.ts:96`). `TerrainFx` (`src/game/fx/terrain-fx.ts:119`) consumes it; the view sparks at the point (`MAX_SPARKS` cap in `terrain-view-parts`) and speaks "Rock blocks the shot." (`BLOCKED_LINE`). `terrain-fx.test.ts:66` and `terrain-view-parts.test.ts:101` pin both, and reduced motion keeps the information cues (header of terrain-fx.ts). Those tests already fail without the cue, so no new test is added. The "stun" in r123 is not a rock effect: the sim has no rock-to-player stun, so it was most likely an enemy cast or a crowd-control effect the bot did not read, which the cc cues cover. If a blast (area) hitting a rock, as opposed to a projectile, is still wanted, it needs a new sim event, which this idea excludes; file that separately as a sim idea.
