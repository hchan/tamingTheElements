---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: bug
parent: online-peer-gone-flake-watch-1222
---
# online-result peer-gone: sweep past the grace until the event shows

`tests/e2e/online-result.spec.ts` "Opponent gone after the stall timeout" failed in 3 of the last 4 nightlies (`relay peer-gone` expected 1, got 0) and passes on short-lane repeats. The spec skewed the relay clock past DISCONNECT_GRACE_MS and called `rig.core.sweep()` exactly once, then polled the count for 15 s without sweeping again. `sweep()` (src/core/relay/core-session.ts) only emits when `now - disc[s] >= grace`; `disc` is stamped with the relay's (skewed) `ctx.now()` when the close is recorded, so any close recorded after the skew restarts the grace and the single sweep finds nothing, and nothing ever sweeps again. The production relay sweeps on a timer.

The late-close theory was refuted by the first PC run (re-skewing 8 times still gave 0). Diagnostic dump on the second PC run (2 of 18 failed) showed the real cause: the relay events were `[match-start, result]` and the match record was `live:false` with both RESULTs (winner none, 0 ticks) recorded. Under load page a's own stall timeout fires before `a.close()`, so a submits its no-winner RESULT too; the relay completes the match on the two agreed results and `sweep()` skips a non-live record. That is the relay working as designed, not a relay bug, so no src/core change.

Fix: the spec accepts "match already completed by both RESULTs" (annotated) and asserts peer-gone only when the match was open at the drop; `sweepPastGrace` (tests/e2e/helpers/peer-gone-sweep.ts) sweeps like the production timer and names events and match records when nothing shows.

## Outcome
Test: `tests/repo/online-peer-gone-sweep.test.ts` (helper unit test) and `tests/e2e/online-result.spec.ts` (PC: 18 passed over repeat-each 6 after the fix; 2 of 18 red before it). Regression row docs/qa-regressions/2026-12-23-online-result-opponent-gone-after-the-stall-timeout-fail.md.
