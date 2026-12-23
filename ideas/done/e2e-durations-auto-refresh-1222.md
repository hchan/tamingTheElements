---
status: done
added: 2026-12-22
priority: high
size: M
sim: no
class: process
---

# e2e-durations sec refreshes automatically after each full nightly run

Measured 2026-12-22: `tools/ci/e2e-durations.json` holds stale per-spec seconds that sent three trim builders to specs that were already small: arcade-weather recorded 175 s, measured 46 s; stage-hazards recorded 274 s for 4 tests, measured 55 s for 1 test; trap-art recorded 175 s, measured 68 s. Only `srcTests` is re-synced automatically; `sec` is rewritten only by a hand-run `e2e:durations --from <results.json>`, and the file also feeds e2e-order and e2e-nightly-set. Goal: after every full nightly collect, run the `--from` logic on the collected nightly-results.json (rows only for specs that run executed), and deliver the refreshed file to main through the merge queue, never a hand commit or push.

## Outcome

The nightly collect publishes the restamped e2e-durations.json as a ready branch for the merge queue (opt-in). Tested in tests/repo/e2e-durations-auto-refresh.test.ts.
