---
status: done
priority: low
added: 2026-12-10
---
# Firebird cast abort, built dark (slice of archon-special-piece-behaviours)

Added `CAST_ABORT_ENABLED = false` in src/core/sim/systems/arcade/cast-abort.ts and `abortSwings` (optional `enabled` argument, the test seam). Called at the top of `meleeSystem` (melee.ts): with the flag on, a held Guard cancels the caster's unhit melee wind-up (swing freed, frozen flag cleared; cooldown stays spent; no new state slot). Test: cast-abort.test.ts (flag on cancels and the caster walks; flag off unchanged). Flag off: hash unchanged, no SIM_VERSION bump.

Remaining (on the open idea ideas/brainstorm/archon-special-piece-behaviours.md): flip the flag, abort of in-flight projectile casts, SIM_VERSION bump, golden:record and balance:compare with a stated reason.
