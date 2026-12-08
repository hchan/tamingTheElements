---
status: idea
added: 2026-11-30
priority: medium
---

# Area blast hitting a rock emits no sim event

sim: yes. size: M. SIM-HELD: do not start while a sim hold or the single sim claim applies (`pool:check --sim yes`).

## Problem
Only single shots emit `projectileBlocked` (src/core/sim/systems/arcade/terrain.ts:96). An area blast that hits a rock emits no sim event, so the view has no cue (the spark and "Rock blocks the shot." line in src/game/fx/terrain-view.ts hang off `projectileBlocked`).

## Goal
Emit an event (for example `blastBlocked` with position) when an area blast is stopped or clipped by a rock, and have terrain-view show the same spark and line.

## Files
- src/core/sim/systems/arcade/terrain.ts, the event type list, src/game/fx/terrain-view.ts
- Tests: a core unit test for the event; replay goldens must stay identical unless events feed the hash (check; if they do, record with a stated reason).

## Acceptance
- The unit test fails without the event; determinism and golden tests green; gate:commit green; real-game screenshot of the spark.
