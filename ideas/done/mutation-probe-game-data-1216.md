---
status: done
added: 2026-12-16
sim: no
priority: medium
---
# Mutation probe: src/game/hud pure helpers (game-data-1216)

No src/game/data, storage or settings dir exists; probed pure HUD helpers (no Phaser) in src/game/hud not in earlier probe tables. 19 mutations, 16 red before, 3 survivors killed by `src/game/hud/game-data-mutation-probes.test.ts`. Two more survivors are equivalent (below).

| Module | Mutation | Before | Test added |
|---|---|---|---|
| cancel-window.ts | `left < 0` to `<= 0` | red | n/a |
| cancel-window.ts | `comboHits !== prev` to `> prev` | red | n/a |
| cancel-window.ts | zero-window fraction 0 to 1 | red | n/a |
| cancel-window.ts | `comboHits === 0` to `<= 0` | green | none: equivalent (counts never negative) |
| cast-lock.ts | `Math.min` to `max`; both `> 0` guards to `>= 0` | red | n/a |
| cleanse-clock.ts | cooldown + 1 | red | n/a |
| cleanse-clock.ts | `tick < last` to `<=` | green | same-tick resync keeps cooldown |
| cleanse-clock.ts | `round !== this.round` to `>` | green | lower round clears |
| combo-cut.ts | overlap `>`/`<` to `>=`/`<=` | red | n/a |
| combo-cut.ts | `top + displayHeight` to `+ 1` | green | box bottom boundary and originY |
| combo-cut.ts | `=== 0` to `!== 1` | green | none: equivalent (fade is only 0 or 1) |
| cut-numbers.ts | overlap `>`/`<` to `>=`/`<=`; `CUT_KEY` always true | red | n/a |
| stun-secs.ts | `ticks > 0` to `>= 0`; `Math.max(0` to `Math.max(1` | red | n/a |
