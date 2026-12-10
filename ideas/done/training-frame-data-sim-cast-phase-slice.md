---
status: done
priority: low
added: 2026-12-10
---

# Training frame data: sim cast-phase reader (dark slice)

Goal: first slice of [training-frame-data-sim-cast-phase](../brainstorm/training-frame-data-sim-cast-phase.md). sim: yes, DARK (default-OFF flag, no golden or balance movement, no SIM_VERSION bump).

Done: `CAST_PHASE_TRACE_ENABLED` (false) in `src/core/sim/arcade-numbers.ts`; `castPhase(s, id, slot, on = flag)` in `src/core/sim/systems/arcade/cast-phase.ts` names the phase (startup, active, recovery) of a slot's last cast from the cooldown booking, read only, no new state. Test `cast-phase.test.ts` pins default-off and the phase walk with the flag on.

## Remaining

- Nothing calls `castPhase` yet: the Training readout (training-frame-data.ts) still uses FRAME_TRACE; wire it for moves with neither hit nor buff, then flip the flag when the view needs it.
- A true wind-up (spawn after a delay) is not modelled; the sim still casts on the command tick, so startup comes from `delayAfterAttackTicks`.
