---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---
# The busiest 3v3 fight creates no growing number of objects, and its hero and shot drawing has no waste worth fixing

## Goal

In the busiest 3v3 fights, the world drawing (heroes, shots, effects, floor marks; not HUD text) should do no wasted work and
create no growing number of objects. Count it in the real view modules under a counting Phaser stub and fix only what is
measurably wasteful or grows over a match, with no change to how anything looks.

## Outcome

Nothing was changed. 4 3v3 Arcade matches, all 24 heroes, ran through the real Arena and view modules on a counting fake
scene: 9047 frames, the first 100 frames of each match left out. "Views" means `src/game/views/` and `src/game/scenes/`.

| Per drawn frame | Value | How known |
| --- | --- | --- |
| Game objects created / destroyed, all drawing code | 0.10 / 0.01 mean; views destroy none | counted |
| Objects alive (samples every 500 ticks) | 346 to 483, no growth; 2 to 5 particle emitters | counted |
| Textures generated | 23 in all 4 matches, 1 of them by views | counted |
| Graphics commands | 1181 mean, 2280 p99, 3433 worst; none from views | counted |
| Tweens and timers | none in the fight drawing path | read with `git grep`, not counted |
| Same-value `setDepth`, views / fx | about 10 / 14 | counted |
| Same-value `setTint` / `setFrame` / `setTexture`, views | about 11 / 4 / 1 | counted |
| One sort of 500 already sorted objects | about 0.004 ms | measured in Node |
| JS time in views | about 0.17 ms | estimate: CPU profile over the fake scene |
| JS allocations in views | about 32 kB | estimate: heap sampling, includes boxing caused by the fake scene |

Why none of it is worth a change, read from the shipped Phaser source:

- `setDepth` queues a display list sort even for the same value, but there is at most one sort per frame, and Phaser uses the
  native sort on current browsers. `src/game/fx/idle-aura-draw.ts` writes the same depth every frame too, so a change in views
  alone would have removed the sort only from frames with no such write.
- A repeated `setTint` is four field writes. A repeated `setFrame` or `setTexture` is a frame lookup and a size update. Neither
  redraws a canvas or uploads a texture.

Outside this slice and not measured for cost: all the Graphics commands come from `src/game/fx/` and `src/game/hud/`. The
largest sources are `src/game/hud/action-bar-view.ts` (243 a frame), `src/game/fx/terrain-ambient.ts` (179),
`src/game/fx/gem-view.ts` (153) and `src/game/fx/trap-view.ts` (87). Any next look at drawing cost should start there, in a
real browser.

The counting harness was a temporary test and is not committed. No test was added, because nothing was fixed.

Unproven: GPU cost and real browser frame time (a Node measurement shows neither).

## Files

- `ideas/done/busy-fight-drawing-cheap-1228.md`
