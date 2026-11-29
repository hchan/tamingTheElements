---
status: done
added: 2026-11-29
sim: no | size: S
---

# Floor contrast shots need the element stage floors

The arenaDemo URL used by tests/e2e/headless-fixed-tick-shots.spec.ts shows the same tilemap floor for fire, water, air and earth heroes, so it cannot judge Chaos halo or sprite contrast per element floor. Capture through the arcade stage pick (arcade-stage-floors.spec.ts has the route) at fixed ticks and judge each floor against the weakest sprites. Related: [headless-screenshot-followups](../brainstorm/headless-screenshot-followups.md), [ability-telegraphs](../brainstorm/ability-telegraphs.md).

Done: tests/e2e/arcade-floor-contrast-shots.spec.ts (long gate, P2) takes idle and super shots on each arcade element stage via the weather swap, saved to .scratch/floor-contrast/.
