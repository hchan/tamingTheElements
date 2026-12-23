---
status: done
added: 2026-12-23
sim: dark
size: M
priority: medium
---

# Luminance dark phase wiring (slice 1 of archon-luminance-sim-slot)

Pure dark wiring for [archon-luminance-sim-slot](../brainstorm/archon-luminance-sim-slot.md): `LUMINANCE_SIM_ON = false`, integer phase from the
tick (`luminancePhaseIndexAt`), per-element pm (`luminanceElementPm`), and `luminanceDamage` clamped through the shared `capDamage`,
called from `arcadeHitAmount` only behind the flag. No SIM_VERSION bump, no golden or baseline change, no SimState or ArcadeW slot.

Next slice (not here): the phase-change event and the ArcadeW slot (layout and hash change), then SIM bump, goldens and balance re-record.

Outcome: built dark (flag off, hash identical to main); test tests/repo/luminance-dark.test.ts.
