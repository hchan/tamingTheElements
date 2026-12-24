---
status: done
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

## Outcome

`MAGIC_ENABLED` (false) in `src/core/data/arcade-magic.ts` now sets the magic flag in the Arcade launch setup, the dev demo, the match runner (`TTE_SIM_FLAGS` still overrides) and the four AI-played Arcade goldens. The default sim flags are unchanged, and no golden, baseline or `SIM_VERSION` changed.

Tests: `src/game/app/magic-live-switch.test.ts` and `tests/repo/magic-live-switch-tools.test.ts` (both inject each switch value).
