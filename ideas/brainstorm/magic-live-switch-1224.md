---
status: idea
priority: high
added: 2026-12-23
sim: no
size: S
---

# magic-live-switch-1224

Goal: (sim-dark, claim with --sim dark) one constant MAGIC_ENABLED = false drives withMagic at every production-like site; DEFAULT_SIM_FLAGS stays false

Files: src/core/data/arcade-magic.ts, src/core/index.ts, src/game/app/arcade-setup.ts, src/game/scenes/arena-logic.ts, tools/sim/run-match-sim.ts, tools/gen/record-golden.ts, docs/design/dark-flags.md

Test: setup flags follow the switch

Acceptance: goldens and baselines unchanged
