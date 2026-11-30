---
status: idea
added: 2026-11-29
size: S
---

# Arcade start with Curomo vs Pax never reaches viewsReady (PC full lane)

Evidence 2026-11-29: tests/e2e/arcade-stage-floors.spec.ts "water" (job 20261129-123535-full-dd020c) and the unmodified main status-ring.spec.ts "slow ring on the water floor" (job 20261129-123111-full-26dfca) both time out at waitForArena (30 s). Snapshot: route #versus, scene Arena, tick 0, paused, viewsReady false; page shows "Press to join in (J)". Same on the Mac fallback. Blocks the water-stage ring plate screenshots (ring-plate-slow); needs a look at why viewsReady stays false for this pair (route says #versus although the URL is #arcade).
Size S. Sim-blocked: no.
