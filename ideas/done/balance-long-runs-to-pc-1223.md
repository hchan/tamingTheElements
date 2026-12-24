---
status: done
priority: medium
class: process
added: 2026-12-23
---

# Long balance runs go to the 4060 by default

## Problem

`balance:pc` exists but `balance:compare` still ran everything on the Mac. A 4-seed PC run is slower (289 s vs 184 s with queueing), so only long runs should move.

## Proposed fix

`pnpm balance:compare` runs tools/ci/balance-route.ts: pure `balanceRoute(argv, env)` sends `--seeds` >= 32, `--seeds-2v2` or `--team-size 2` to balance:pc, the rest to the Mac. `--local` / TTE_BALANCE_LOCAL=1 force the Mac, `--pc` forces the PC; balance:pc exit 90 or 94 falls back to the Mac. New offload-routes row `balance:compare-long`.

## Test

tests/repo/balance-route.test.ts.

## Outcome

Done: `balance:compare` routes long runs to the PC, short to the Mac. Test: tests/repo/balance-route.test.ts.
