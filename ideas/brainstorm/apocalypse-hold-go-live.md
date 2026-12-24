---
status: idea
priority: medium
added: 2026-12-24
---

# Flip APOCALYPSE_HOLD_ENABLED (go-live)

## Problem
Measured 2026-12-23: GO (balance neutral, max delta 1.0 pp in 1v1 and 2v2, 64 seeds; slug apocalypse-hold-measure-1223). The flag is still off in src/core/sim/systems/arcade/apocalypse.ts.

## Proposed fix
Flip after the Ember and Rokcore SIM bumps land (one sim slot at a time). Needs a human-feel play check of the 30-tick hold, a SIM_VERSION bump, golden and baseline re-record with a stated reason, and the dark-flags ledger row updated.

## Test
src/core/sim/systems/arcade/apocalypse-hold.test.ts with the flag on; goldens green after record; tests/repo/dark-flags-ledger.test.ts.
