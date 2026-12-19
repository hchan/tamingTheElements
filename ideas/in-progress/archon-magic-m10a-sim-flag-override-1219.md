---
status: in-progress
added: 2026-12-19
priority: medium
sim: no
---

# Archon magic M10a: sim-flag override for sim:match and balance:compare

Let `pnpm sim:match` and `pnpm balance:compare` force sim flags (for example withMagic on vs off) so the M10 measurement can compare them. The override already exists as `TTE_SIM_FLAGS` (tools/sim/sim-flag-override.ts, wired into run-match-sim, run-match and balance); this slice adds a runner-level test proving an override reaches the match runner's SimFlags and an unknown name is rejected, and records the usage in docs/design/archon-magic.md. Defaults stay unchanged.
