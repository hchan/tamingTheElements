---
status: done
priority: medium
added: 2026-12-10
sim: yes
---

# Delayed hyper context, dark

Goal: `src/core/sim/systems/arcade/delayed-hyper.ts` with `delayedHyperContextOf` and `delayedHyperReady` (flag off) building the `delayedHyperAllowed` context from world state (meter, super on the active hero, living bench, ticks since super start; no assist state yet). Parent idea: `ideas/brainstorm/mvc-team-meter-and-dhc.md`.

Progress (2026-12-10): done; nothing imports it, no SimState field, no SIM_VERSION bump, goldens unchanged.
