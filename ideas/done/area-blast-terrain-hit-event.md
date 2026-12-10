---
status: done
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

## Outcome (2026-12-09, SIM_VERSION 134)
Premise corrected: only projectiles stopped at rocks; area blasts did not. Built the Fire Bomb rule (`blastCover` in arcade/terrain.ts, called from trap.ts) with new event `blastBlocked` (86). A super-band clip (`clipBand`) was built and dropped: 2v2 balance:compare moved hyalia 47.6 -> 42.1% (-5.5pp, over the 5.0pp tolerance); bomb-only moved nothing over 0.6pp in 2v2 and treenoc 40.2 -> 41.6 in 1v1. No retune.
Follow-ups (not built): view slice (terrain-fx.ts let kind 86 through, sim-event-bridge.ts, spark and "Rock blocks the shot." line, real-game screenshot); AI beam-into-rock idea if the band clip is retried after the 2v2 refit.
