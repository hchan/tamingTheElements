---
status: done
added: 2026-12-17
priority: low
---
# weak-tests-core-gt0-b-1217

Replace `toBeGreaterThan(0)` with exact values in src/core n-z tests: melee.test.ts (cooldown 151 and 51), swap-allowed.test.ts (swapBlock 16), verify-log.test.ts (firstDivergentTick 50). Skipped: data-table key counts, relay sessionId (not stable), status deltas count, clock property hits.
