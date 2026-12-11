---
status: done
priority: medium
added: 2026-12-10
---
# Lavax Lava Crack balance measurement

Goal: measure arcade 1v1 full roster and 2v2 win rates with `LAVA_CRACK_ENABLED = true` and `ARCADE_AI_LAVA_ON = true` (local flip in src/core/data/arcade-traps.ts and src/core/agents/scripted-ai/arcade-lava.ts, both reverted; `git diff HEAD -- src` empty). Measurement only: no retune, no baseline re-record, no SIM bump. Method copied from [morblass-rime-urchin-balance-measure](morblass-rime-urchin-balance-measure.md). The code calls it Lava Crack, the parent idea calls it Magma Vent.

Result (measurement, 2026-12-10): verdict GO against the 5pp gate, in both 1v1 and 2v2.
- Arcade 1v1 full roster (24 heroes, 16 seeds) vs arcade-full-baseline: no hero moved more than 5pp. Lavax 54.9 -> 55.4 (+0.5pp). Largest: ouroth +0.9, echo -0.8, rokcore +0.6. Stalemates 2 -> 2, timeouts 0 -> 0. Melee vs ranged 44.5% -> 44.2%.
- Arcade 2v2 (8 seeds) vs arcade-2v2-baseline: no hero beyond 5pp. Lavax 47.3 -> 47.8 (+0.5pp). Largest: treenoc +2.7, quarrak -2.1, ouroth -1.6, pax -1.6, umbrel +1.6. Stalemates 0 -> 0, timeouts 0 -> 0. Melee vs ranged 52.6% -> 52.6%.
- Control: the same 2v2 run with both flags off reproduces the baseline exactly (every hero +0.0pp, stalemates 0 -> 0), so the baseline is not stale and the moves above come from the flags.
- Note: the 1v1 moves are tiny (Lavax +0.5pp), so the AI rarely plants the crack in a decisive way; 2v2 moves of 2 to 3pp on non-Lavax heroes are within 8-seed noise (about 1pp per match swing); none beyond the gate, so no 64-seed confirmation is owed.
- Gap: measures AI plus data flags together only; nothing about player-side feel. Remaining: flip both flags with SIM_VERSION bump and re-recorded goldens/baselines (a separate sim brief). Parent: ideas/brainstorm/signature-slot3-lavax.md.
