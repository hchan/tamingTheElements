---
status: idea
added: 2026-11-29
sim: no | size: S
---

# Floor contrast shots need the element stage floors

The arenaDemo URL used by tests/e2e/headless-fixed-tick-shots.spec.ts shows the same tilemap floor for fire, water, air and earth heroes, so it cannot judge Chaos halo or sprite contrast per element floor. Capture through the arcade stage pick (arcade-stage-floors.spec.ts has the route) at fixed ticks and judge each floor against the weakest sprites. Related: [headless-screenshot-followups](headless-screenshot-followups.md), [ability-telegraphs](ability-telegraphs.md).
