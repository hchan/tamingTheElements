---
status: idea
priority: low
sim: no
added: 2026-12-15
---

# Record TTE_SIM_FLAGS in balance baseline/report params

archon-magic-m10a-balance-flag added `TTE_SIM_FLAGS` (tools/sim/sim-flag-override.ts). The override is not written into the params stored in a balance report, so `balance:compare` cannot warn that a comparison used forced flags, and no full `sim:match` run with a valid override was made (only the unknown-flag error path). Write the override into the report params, warn in compare, and add one real `sim:match` run to the test.
