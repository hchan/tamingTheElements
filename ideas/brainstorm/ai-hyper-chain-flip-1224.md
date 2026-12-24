---
status: idea
priority: medium
added: 2026-12-23
parent: mvc-team-meter-and-dhc
sim: yes
size: M
blocked-by: ai-hyper-chain-knob-override-1224
---

# Normal and Hard AI chain supers

## Problem

Players can chain partner supers; the AI never does.

## Proposed fix

Measure 2v2 at 64 seeds with the knob on against off (coordinator-run). If every hero stays within 5.0 pp, flip `ARCADE_AI_HYPER_CHAIN_ON`, bump SIM_VERSION and re-record goldens and the baseline with that reason. Otherwise record NO-GO and leave it off.

## Test

The default-off pin in the `arcade-hyper-chain` tests becomes default-on; Easy still never chains.
