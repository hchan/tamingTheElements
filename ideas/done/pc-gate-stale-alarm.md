---
status: done
size: S
added: 2026-11-29
---
# pc-gate STALE alarm

Add pure tickStale(now,status) in tools/ci/pc-gate-logic.ts; pc:gate status prints STALE: no tick for N min when the last update is older than 2x30 min outside 22:30-07:00, or a job is pending past STALE_PENDING_MS. Files: tools/ci/pc-gate-logic.ts, tools/ci/pc-gate.ts, tests/repo/pc-gate-logic.test.ts.

Acceptance: a status pending for 37 h reports stale; no alarm inside the night window.
No src/core. No laptop gates; PC via the router or pnpm gpu:* only. Source: planner brief S2 (owner 2026-11-29 offload plan).
