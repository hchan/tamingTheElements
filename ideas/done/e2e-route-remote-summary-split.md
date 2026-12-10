---
status: done
added: 2026-12-08
sim: no
size: S
---

# e2e-route-remote-summary-split

Move the pure report helpers (fetchPlan, serverTrouble, printServerTrouble, Summary, summarize, dur, pcShotDir) of tools/ci/e2e-route-remote.ts into e2e-route-summary.ts; re-export; add direct tests for fetchPlan thresholds and serverTrouble.

Files: tools/ci/e2e-route-remote.ts, tools/ci/e2e-route-summary.ts, tests/repo/e2e-route-summary.test.ts
Test: tests/repo/e2e-route-*.test.ts
Acceptance: e2e-route-remote.ts under 420 lines; existing tests unchanged and green
