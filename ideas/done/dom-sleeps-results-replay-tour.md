---
status: done
added: 2026-12-15
priority: medium
---

# Drop real sleeps in results-replay and tour dom tests

sim: no | size: S | blocked-by: none

Replace the 10 ms sleep in src/game/app/results-replay.dom.test.ts (vi.waitFor) and the 30 ms sleep in src/game/app/tour.dom.test.ts (setImmediate turns for the unhandled-rejection absence check); remove both entries from ALLOWLIST_PENDING_BRANCHES in tests/repo/dom-no-real-sleeps.test.ts.
