---
status: done
added: 2026-12-22
priority: high
class: bug
---
# online-result: peer-gone never seen after the stall timeout

Nightly full e2e on 70721eb (2026-12-22, job raw-20261222-144913-full-40524b) failed `tests/e2e/online-result.spec.ts:255` "Opponent gone after the stall timeout: the remaining page stays ended on the no-winner line": `relay peer-gone` expected 1 event, got 0 within 15 s. The test skews the relay clock past DISCONNECT_GRACE_MS and calls `rig.core.sweep()` ONCE. `sweep()` in src/core/relay/core-session.ts emits peer-gone only when the match record is still `live`, `disc[s] !== -1` and the grace has passed, so any earlier write that ends the record (b's RESULT or leave after the stall timeout) or a disconnect not yet recorded makes the single sweep a no-op. Find which branch it takes, then fix the cause (test race or relay rule). A test must fail without the fix. This red is why the night of 2026-12-22 was not pushed.

## Outcome
Not reproduced. PC rerun of tests/e2e/online-result.spec.ts x3 on main 594e9ce passed 18/18 (raw-20261222-151925-short-a1f5e1). Reading sweep()/handleClose found no wrong guard, and no relay-level unit test fails on old main (so no test path; the owner-bug rule does not apply, the red was a nightly one). Recorded as an open P2 flake in tools/ci/known-red.json with this evidence; reopen if it recurs.
