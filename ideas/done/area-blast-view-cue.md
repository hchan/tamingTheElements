---
status: done
priority: low
added: 2026-12-08
---

# Area blast view cue

View cue for event kind 86 blastBlocked (spark plus "Rock blocks the shot." line). T2 of area-blast-terrain-hit-event.

DONE (2026-12-09): TerrainFx lets blastBlocked (kind 86) through to the same spark and "Rock blocks the shot." line as projectileBlocked; the lesson bridge maps it to "blocked"; audio stays silent (arcade-cues reason updated). Tests: terrain-fx, terrain-view-parts, sim-event-bridge. Long-gate e2e (visual, ~35 s) tests/e2e/arcade-blast-blocked-shot.spec.ts: earth stage, rock between a Fire Bomb and the foe. Screenshot checked: spark at the blast, bomb ring on the foe.
