---
status: idea
added: 2026-11-12
sim: yes (counter-swap on block; SIM_VERSION bump) | size: medium | blocked-by: mvc-assists-and-tag
priority: medium
---

# Variable counter

Source of the idea: Marvel vs Capcom 2. Counter-swap out of block pressure by spending meter to bring in a partner with a hit. A defensive tag option that makes Guard pressure riskier.

Progress: dark slice landed 2026-12-10 (src/core/data/arcade-counter-swap.ts: COUNTER_SWAP_ENABLED=false, COUNTER_SWAP_COST=2 bars ESTIMATE, counterSwapAllowed). Design: the only tag that ignores isFree for block-stun; respects TAG_COOLDOWN_TICKS; the entrance attack runs as a hit. Sim wiring, SIM_VERSION bump and the FUN-DESIGN entry are still open.
