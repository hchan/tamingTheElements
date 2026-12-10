---
status: done
priority: low
added: 2026-12-10
---

# Counter-swap sim wiring (dark)

Goal: slice of ideas/brainstorm/mvc-variable-counter.md. Tag out of block-stun behind COUNTER_SWAP_ENABLED (false).

Progress: done 2026-12-10. src/core/sim/systems/swap.ts: swapAllowed and swapSystem take an optional trailing flag defaulting to COUNTER_SWAP_ENABLED; a block-stunned hero (nothing else busy) may use the existing swap1 tag when counterSwapAllowed passes (meterOf, tag cooldown, living bench), then spendMeter(COUNTER_SWAP_COST) and the block ends. The entrance attack stays a hit. No command bit, no snapback, no SIM_VERSION bump, goldens unchanged. Test: src/core/sim/systems/arcade/counter-swap.test.ts.
