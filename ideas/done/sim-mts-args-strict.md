---
status: done
added: 2026-12-01
---

# tools/sim .mts scripts: strict CLI arg parsing

## Problem

Integer args of several tools/sim .mts scripts were not parsed strictly.

## Proposed fix

Added tools/sim/cli-int.mts and used it in low-races/lowraces.mts, snag-trap-teams.mts, summarize-partners.mts and trap-ablation/trapstats.mts.

## Test

Added tests/repo/sim-cli-int.test.ts.

Done: 2026-12-01. tools/sim/cli-int.mts `parseIntArg` (digits only, bounded, exit 2) used in lowraces, trapstats, snag-trap-teams and summarize-partners; tests/repo/sim-cli-int.test.ts.
