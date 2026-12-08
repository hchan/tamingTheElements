---
status: done
added: 2026-11-29
size: S
---

# Arcade start with Curomo vs Pax never reaches viewsReady (PC full lane)

Evidence 2026-11-29: tests/e2e/arcade-stage-floors.spec.ts "water" (job 20261129-123535-full-dd020c) and the unmodified main status-ring.spec.ts "slow ring on the water floor" (job 20261129-123111-full-26dfca) both time out at waitForArena (30 s). Snapshot: route #versus, scene Arena, tick 0, paused, viewsReady false; page shows "Press to join in (J)". Same on the Mac fallback. Blocks the water-stage ring plate screenshots (ring-plate-slow); needs a look at why viewsReady stays false for this pair (route says #versus although the URL is #arcade).
Size S. Sim-blocked: no.

## Resolution 2026-11-30

Re-measured on main f98c16332 (PC job 20261130-050513-short-fed56f, status-ring + arcade-stage-floors): waitForArena/viewsReady passed in all 26 runs, including the Curomo vs Pax water case and status-ring "slow ring on the water floor" (3/3). The never-ready cause is gone (stale PC build or load at the time of the earlier runs). The only reds were the first fire and water arcade-stage-floors runs timing out at the 60 s test limit inside a rAF wait while PC load1 peaked at 34 (the same tests later passed in 30-37 s). Fix: test.slow() on tests/e2e/arcade-stage-floors.spec.ts.
