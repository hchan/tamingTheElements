---
status: done
priority: medium
added: 2026-12-10
---
# Ishimi Bloat Slime balance measurement

Goal: measure arcade 1v1 full roster and 2v2 win rates with `BLOAT_SLIME_ENABLED = true` and `ARCADE_AI_SLIME_ON = true` (local flips in src/core/data/arcade-traps.ts and src/core/agents/scripted-ai/arcade-slime.ts, reverted; `git diff main -- src` empty). Measurement only: no retune, no baseline re-record, no SIM bump. Method copied from [pax-tusks-balance-measure](pax-tusks-balance-measure.md).

Result (measurement, 2026-12-10): verdict GO against the 5pp gate on both 1v1 and 2v2 (no hero beyond 5pp).
- Arcade 1v1 full roster (24 heroes, 16 seeds) vs arcade-full-baseline: no hero moved more than 5pp. Ishimi 52.7 -> 49.2 (-3.5pp, largest); next nykra +1.6, umbrel +0.8. Stalemates 2 -> 2, timeouts 0 -> 0. Style melee vs ranged 44.5% -> 44.9%.
- Arcade 2v2 (8 seeds) vs arcade-2v2-baseline: no hero beyond 5pp. Largest: rokcore 50.0 -> 53.8 (+3.8), curomo +3.3, sindarosa -3.2, brazgor -2.7, ishimi 49.5 -> 47.3 (-2.2). Stalemates 0 -> 0, timeouts 0 -> 0. Style melee vs ranged 52.6% -> 52.3%.
- Control: the same 2v2 run with both flags off reproduces the baseline exactly (every hero +0.0pp, stalemates 0 -> 0, timeouts 0 -> 0), so the baseline is not stale and the moves above come from the flags. At 8 seeds the 2v2 moves of 3-4pp on heroes with no Slime link (rokcore, curomo, sindarosa) may be noise (one or two matches swing a hero about 1pp); a fail at 8 seeds would also have needed a rerun before being believed. Unverified.
- Gaps: no 64-seed 2v2 run (seeds fixed in ARCADE_2V2_PARAMS, no CLI flag), not needed as nothing failed. Ishimi lost 3.5pp in 1v1, inside the gate but the one hero-specific signal. The flip itself still needs SIM_VERSION bump and re-recorded goldens/baselines.
Parent: ideas/brainstorm/signature-slot3-ishimi.md.
