---
status: done
priority: medium
added: 2026-12-10
---
# Morblass Rime Urchin balance measurement

Goal: measure arcade 1v1 full roster and 2v2 win rates with `RIME_URCHIN_ENABLED = true` and `ARCADE_AI_URCHIN_ON = true` (local flip in src/core/data/arcade-traps.ts and src/core/agents/scripted-ai/arcade-urchin.ts, both reverted; `git diff HEAD -- src` empty). Measurement only: no retune, no baseline re-record, no SIM bump. Method copied from [pax-tusks-balance-measure](pax-tusks-balance-measure.md).

Result (measurement, 2026-12-10): verdict GO against the 5pp gate, in both 1v1 and 2v2.
- Arcade 1v1 full roster (24 heroes, 16 seeds) vs arcade-full-baseline: no hero moved more than 5pp. Morblass 57.9 -> 57.1 (-0.8pp). Largest: vortigal -1.7, wispera +1.1, morblass -0.8. Stalemates 2 -> 2, timeouts 0 -> 0. Melee vs ranged 44.5% -> 44.5%.
- Arcade 2v2 (8 seeds) vs arcade-2v2-baseline: no hero beyond 5pp. Morblass 50.0 -> 47.8 (-2.2pp). Largest: morblass -2.2, vortigal +2.2, abyssor +1.7. Stalemates 0 -> 0, timeouts 0 -> 0. Melee vs ranged 52.6% -> 52.8%.
- Control: the same 2v2 run with both flags off reproduces the baseline exactly (every hero +0.0pp, stalemates 0 -> 0, melee vs ranged 52.6% -> 52.6%), so the baseline is not stale and the small moves above come from the flags.
- Note: 8-seed 2v2 fails would be noise-prone (about 1pp per match swing); none occurred here, so no 64-seed confirmation is owed.
- Gap: this run only measures the AI plus data flags together; it says nothing about player-side feel. Remaining: flip both flags with SIM_VERSION bump and re-recorded goldens/baselines (a separate sim brief). Parent: ideas/brainstorm/signature-slot3-morblass.md.
