---
status: done
added: 2026-12-08
sim: no
size: M
priority: medium
---

# Split tools/ci/pc-gate.ts (754 lines)

Measured 2026-12-08: the largest non-test source file in src/game, src/ui and tools. The owner wants files kept small (SOLID).

## Proposed fix

After the freeze lifts and with the PC gate idle, split pure decision logic (decide(), status shaping) from the I/O and submit code into sibling modules; no behaviour change; the existing pc-gate tests stay green unchanged.

## Test

The pc-gate tests in tests/repo pass untouched; file-size test stays green.

## Remaining (2026-12-10 closeout)

Partly shipped: pure decision logic lives in `tools/ci/pc-gate-logic.ts` (282 lines) and failure parsing in `tools/ci/pc-gate-failure.ts`, plus `pc-gate-fallbacks.ts`, `pc-gate-notify.ts`, `pc-gate-real.ts`, `pc-gate-stale.ts`. Open: `tools/ci/pc-gate.ts` itself is still 767 lines (grew since the 754 measured); split its I/O and submit code.

- 2026-12-10: slice pc-gate-nightly-read-split done (nightly status reads in tools/ci/pc-gate-nightly.ts; pc-gate.ts 719 lines).
- 2026-12-10: slice pc-gate-alarms-split done (alarms in tools/ci/pc-gate-alarms.ts, status store in tools/ci/pc-gate-store.ts; pc-gate.ts 567 lines).
- 2026-12-10: slice pc-gate-collect-split done (collect/submit in tools/ci/pc-gate-collect.ts; pc-gate.ts 406 lines).
- 2026-12-11: slice split-pc-gate-ts done (status, describe, detailLines, passesOnMain, unreadableLine, downLine in tools/ci/pc-gate-status.ts, re-exported from pc-gate.ts; pc-gate.ts 337 lines). Idea closed.
