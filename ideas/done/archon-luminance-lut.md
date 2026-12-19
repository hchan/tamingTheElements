---
status: done
added: 2026-12-18
priority: medium
sim: no
---

# Archon luminance phase and damage LUT

Data-only first slice of archon-luminance-sim-slot: `src/core/data/arcade-luminance.ts` (8 tick-driven phases named as in
`tour-hour.ts`, per-element damage pm, pure `luminancePhaseAt` and `luminancePm`) and its test (wrap, one favoured element per
phase, integers, within `TERRAIN_CAP_PM`). Nothing in the sim reads it; no SIM_VERSION or golden change.
