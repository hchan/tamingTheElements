---
status: done
priority: low
added: 2026-12-10
---
# Siren stand-still (cast root), built dark (slice B of archon-special-piece-behaviours)

Added `STILL_CAST_ENABLED = false` in src/core/sim/arcade-numbers.ts, the `stillCastTicks` ability field (Fire Blast, 25
ticks estimate; Sonar Blast is replaced by Snag in Arcade so it cannot show it), `isStillCast` in
systems/arcade/still-cast.ts (derived from the cooldown deadline, no new state), and an optional `still` argument on
`movementSystem` and `startDash`. Test: still-cast-dark.test.ts. Flag off: hash unchanged, no SIM_VERSION bump.

Remaining: flip the flag with real entries, SIM_VERSION bump, golden:record and balance:compare with a stated reason.
