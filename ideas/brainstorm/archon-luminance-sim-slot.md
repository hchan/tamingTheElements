---
status: idea
added: 2026-11-28
sim: yes | size: medium | blocked-by: none
priority: medium
---

# Luminance as a sim slot (Arcade)

Split from archon-bits. Only if the view-only version reads well: one ArcadeW slot, a deterministic tick-driven cycle (integer
phase, no trig, LUT), a small per-element damage pm (cap shared with 2.14/2.15 `capDamage`), an event for the phase change, SIM_VERSION
bump, golden and balance re-record with a stated reason. Needs an Opus plan first (sim and goldens).

- 2026-12-17: blocked-by cleared (owner removed the NOT PUSHED sim hold, 29aef5aaf); stale-night-hold-blockers-1217.
- 2026-12-23: dark phase wiring done (`systems/arcade/luminance.ts`, `LUMINANCE_SIM_ON` false, call in `arcadeHitAmount`; archon-luminance-dark-phase-1223). Next: phase-change event, ArcadeW slot, SIM bump, goldens.
- 2026-12-18: data slice done (`src/core/data/arcade-luminance.ts`, phase and pm LUT, not read by the sim); archon-luminance-lut.
