---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A fight leaves no listeners, timers, page parts or sound behind, the tenth as the first

## Goal

After many fights in one sitting the game is as fast and quiet as in the first one. The Arena scene and what it creates must
not leave listeners, timers, page parts, sound or registry entries behind, whether a fight is rematched, left for the menu
or left while paused.

## Files

- `src/game/scenes/arena-leftovers.dom.test.ts`
- `ideas/done/fight-scene-leaves-nothing-1228.md`

## Outcome

No fault found and no game code changed. `src/game/scenes/arena-leftovers.dom.test.ts` plays ten real Arcade fights in one
page, three ways (stopped and removed, destroyed while playing, destroyed while paused). After each, no window, document,
screen-size or game listener, timer, page node, audible sound node or registry entry is left. It fails when the fight's sound
is not disposed or a screen-size listener is kept.

Not covered by this test: real Phaser objects (textures, tweens, sprites, particles), the lazy view chunks (read only), online
and replay fights. The page's one menu sound player keeps its listeners on purpose.

A hit-effect layer that is idle at shutdown leaves its number-box registry entry on a Board game (`src/game/fx/shock-view.ts`).
It is one entry that the next fight reuses the name of, so it does not grow.
