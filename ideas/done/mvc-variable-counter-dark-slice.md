---
status: done
priority: low
added: 2026-12-08
---

# Variable counter dark slice

Goal: data-only slice of ideas/brainstorm/mvc-variable-counter.md, modelled on arcade-assist.

Progress: done 2026-12-10. src/core/data/arcade-counter-swap.ts (COUNTER_SWAP_ENABLED=false, COUNTER_SWAP_COST = 2 bars, ESTIMATE, pure counterSwapAllowed) plus its test. Design notes: the only tag that ignores isFree for block-stun; it respects TAG_COOLDOWN_TICKS; the entrance attack runs as a hit. Nothing in the sim imports it; no SIM_VERSION bump. docs/FUN-DESIGN.md entry left to another builder.
