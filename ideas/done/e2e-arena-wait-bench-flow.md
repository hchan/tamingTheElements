---
status: done
added: 2026-12-16
priority: low
sim: no
size: S
---

# Use waitForArena in the remaining bare ARENA_READY e2e waits

Commit 01d66275a raised `waitForArena` (tests/e2e/support/wait.ts) to 55 s, but bench-chip-markers, bench-support-real-sim, pseudo3d-rope, app-flow, battle-failures and display-size still use a bare `waitFor(page, ..., ARENA_READY)` capped at 30 s. Switch them to `waitForArena(page)` (same condition; only the limit and failure message change). perf.spec.ts stays (it measures timing).

Acceptance: no bare ARENA_READY waits in those six files; their e2e is green with `--repeat-each 3` via the router; tests/repo/e2e-raw-waits.test.ts green.
