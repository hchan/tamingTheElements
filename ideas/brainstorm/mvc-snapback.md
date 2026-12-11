---
status: idea
added: 2026-11-12
sim: yes (forced tag-swap move; SIM_VERSION bump) | size: medium | blocked-by: mvc-assists-and-tag (Tag rules)
priority: medium
---

# Snapback

Source of the idea: Marvel vs Capcom 2. A move that forces the opponent to swap to their next hero, breaking a hero's momentum or saving a low-life partner. Fits Tag; a meter cost and a long recovery keep it fair.

Progress (2026-12-10): dark data slice landed (`src/core/data/arcade-snapback.ts`, flag off, FUN-DESIGN 2.32); sim wiring still open.

Progress (2026-12-10): dark sim function `forceSnapback` landed in `src/core/sim/systems/arcade/snapback.ts` (flag off, uncalled; see `ideas/done/snapback-forced-swap-dark.md`); remaining: the triggering button and the SIM_VERSION-bumped wiring.
