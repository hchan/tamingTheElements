---
status: done
added: 2026-12-10
priority: low
---

# training frame data: sim cast-phase trace

sim: yes (src/core) | size: medium

Progress: slice 1 (dark `castPhase` reader + flag) done in [training-frame-data-sim-cast-phase-slice](training-frame-data-sim-cast-phase-slice.md); remaining: wire it into the readout.

Optional follow-up split from [training-frame-data-accuracy](../in-progress/training-frame-data-accuracy.md). Measured startup now comes from
the generated FRAME_TRACE (tools/gen/gen-frame-trace.ts), which covers moves with a hit or a buff. Moves with neither
have no measured startup; a sim-side cast-phase trace would give them true startup frames. Low value: the readout already
prints `Startup n/a` for them.

Closed 2026-12-10 (training-cast-phase-wontdo): won't do for now. Wiring `castPhase` into the readout needs an export from `src/core/index.ts` plus a RenderArcade/RenderView accessor in `src/core/sim/view.ts` (neither references it today; `castPhase` and `CAST_PHASE_TRACE_ENABLED` appear only in `src/core/sim/arcade-numbers.ts`, `src/core/sim/systems/arcade/cast-phase.ts` and its test), and it adds no information: `castPhase` derives startup/active/recovery from `delayAfterAttackTicks`, `durationTicks` and the slot cooldown, the same data the readout's no-trace fallback (`frameDataFor`, `LastCastTracker` in `src/game/app/training-frame-data.ts`) already uses. Reopen when the sim models a true wind-up (spawn after a delay; not modelled per the slice-1 note), because only then does the sim hold startup the readout cannot derive.
