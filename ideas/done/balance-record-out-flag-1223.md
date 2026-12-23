---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: bug
---

# balance:record --out overwrites the committed baseline

A builder ran `balance.ts --record --out <path>` and it overwrote the committed baselines in
tests/fixtures/balance/ instead of writing to <path>. In tools/sim/balance.ts the record branch
wrote to the baseline path and ignored `--out`, which only the compare branch honoured.

Fix: `--record --out <path>` writes only to <path>; without --out the default is unchanged; an
unknown flag is refused with exit 2 (parseArgs strict).

## Outcome

`balance.ts --record --out <path>` now writes only to <path> (`recordTargetPath` in tools/sim/balance.ts); default unchanged; unknown flags exit 2. Test: tests/repo/balance-record-out-flag.test.ts (row in docs/QA-REGRESSIONS.md).
