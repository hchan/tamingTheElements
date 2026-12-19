---
status: done
added: 2026-12-17
priority: medium
---
# pc:gate tick resubmit when last green is behind main

Cause (one line): no logic gap; `decide()` in tools/ci/pc-gate-logic.ts already returns `run` for a green sha behind main with nothing pending, and only the clock-hour cadence, min gap, pending nightly, nightly window, load and PC-down guards hold it back, so a long gap means one of those held (read the tick's `skip (...)` line).

Behaviour unchanged; tests/repo/pc-gate-tick-resubmit-green-stale.test.ts pins the decision.
