---
status: idea
added: 2026-12-10
priority: low
---

# training frame data: sim cast-phase trace

sim: yes (src/core) | size: medium

Progress: slice 1 (dark `castPhase` reader + flag) done in [training-frame-data-sim-cast-phase-slice](../done/training-frame-data-sim-cast-phase-slice.md); remaining: wire it into the readout.

Optional follow-up split from [training-frame-data-accuracy](../done/training-frame-data-accuracy.md). Measured startup now comes from
the generated FRAME_TRACE (tools/gen/gen-frame-trace.ts), which covers moves with a hit or a buff. Moves with neither
have no measured startup; a sim-side cast-phase trace would give them true startup frames. Low value: the readout already
prints `Startup n/a` for them.
