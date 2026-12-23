---
status: idea
added: 2026-12-23
priority: medium
size: S
sim: no
class: bug
parent: online-peer-gone-flake-watch-1222
---
# online-result peer-gone: sweep past the grace until the event shows

`tests/e2e/online-result.spec.ts` "Opponent gone after the stall timeout" failed in 3 of the last 4 nightlies (`relay peer-gone` expected 1, got 0) and passes on short-lane repeats. The spec skewed the relay clock past DISCONNECT_GRACE_MS and called `rig.core.sweep()` exactly once, then polled the count for 15 s without sweeping again. `sweep()` (src/core/relay/core-session.ts) only emits when `now - disc[s] >= grace`; `disc` is stamped with the relay's (skewed) `ctx.now()` when the close is recorded, so any close recorded after the skew restarts the grace and the single sweep finds nothing, and nothing ever sweeps again. The production relay sweeps on a timer.

Not proven in the nightly logs (no relay timing was captured); this is the one single-sweep path found by reading the relay, and the fix is test-side. If it fails again after this, the helper throws `no peer-gone event after N sweeps` and the cause is something else (a record that is no longer live), which needs a planner on src/core/relay.

Fix: `sweepPastGrace` (tests/e2e/helpers/peer-gone-sweep.ts) skews and sweeps repeatedly; the spec uses it.

Test: `tests/repo/online-peer-gone-sweep.test.ts` (single skew and sweep yields 0 for a late close; the helper finds it).
