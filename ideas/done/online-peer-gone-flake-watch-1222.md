---
status: done
added: 2026-12-22
priority: medium
class: process
---
# Watch the online-result peer-gone flake

`tests/e2e/online-result.spec.ts` "Opponent gone after the stall timeout" failed once (nightly 70721eb: relay peer-gone 0 events after one sweep). A PC rerun with --repeat-each 3 passed 18/18 and no relay-level repro exists (see [online-peer-gone-sweep-1222](../done/online-peer-gone-sweep-1222.md)). It is recorded as an open P2 entry in `tools/ci/known-red.json`.

Done when: the spec stays green for 5 more nightly runs (close the known-red entry), or it fails again, in which case capture the relay sweep timing and fix the single-sweep race.

## Watch result 2026-12-23 (kept open: the spec failed again)

The spec still runs every nightly (peer-gone is a daily test since [e2e-online-result-trim-1223](../done/e2e-online-result-trim-1223.md); the rotation only skips drop, hidden-tab and chat cases). Source: `.git/tte-gate/nightly-history.jsonl` and `pnpm e2e:runs --n 6 --json`. Rows with no run (stale target) carry no signal.

| nightly (start) | sha | run state | "Opponent gone after the stall timeout" |
| --- | --- | --- | --- |
| 12-22 06:00 | e11fccc | pass | pass |
| 12-22 13:46 | fed2406 | pass | pass |
| 12-22 14:49 | 70721eb | red | FAILED (relay peer-gone 0 events; the original report) |
| 12-23 00:58 | 4607d32 | red | FAILED (same error) |
| 12-23 06:00 | 81dfd54 | not run (stale target) | no data |
| 12-23 07:15 | 52f2ba7 | pass | FLAKY (failed, passed on retry) |
| 12-23 14:19 | 1692962 | red | FAILED (same error, line 255) |

Three of the last four nightly runs failed on the same `relay peer-gone` expectation (Expected 1, Received 0) and a fourth was flaky. The "5 green nightlies" criterion is not met; the other branch of the close criterion applies: capture the relay sweep timing and fix the single-sweep race.

PC rerun on 426c056 (= main 7826ca4): `pnpm e2e -- tests/e2e/online-result.spec.ts --repeat-each 3` 9 passed, 0 failed, 6 skipped (rotated cases). `e2e ran on: PC (queue job raw-20261223-173334-short-38b3fa, short lane)`. It still does not reproduce on the short lane, but it fails in the full nightly (the spec runs after other online specs, so load differs).

Next: a builder captures the relay sweep timing under the full-nightly ordering (run the spec after the preceding online specs in the ordered config) and fixes the race. Priority raised to medium.

Fix 2026-12-23: [online-peer-gone-sweep-race-1223](../done/online-peer-gone-sweep-race-1223.md) (cause: both pages stalled and sent RESULT before page a closed, so the relay finished the match and sweep() correctly emits no peer-gone; the spec now accepts that). Kept open until the next nightlies are green.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

The "Next: a builder captures the relay sweep timing and fixes the race" line above is stale: the fix is on main (online-peer-gone-sweep-race-1223, noted in the Fix line). Real next slice: none to build; watch only. Close the known-red entry when the spec has 5 green nightlies after the fix, or reopen with the sweep timing if it fails again.

## Outcome

Closed 2026-12-27. After the fix in [online-peer-gone-sweep-race-1223](online-peer-gone-sweep-race-1223.md) the test passed without a retry in all 13 completed full runs up to b690fe9 (`.git/tte-gate/nightly-history.jsonl`), three of them at the 22:00 nightly start and the rest on demand. Before the fix it failed or was flaky in 4 of 5. The bar was 5 green runs.
