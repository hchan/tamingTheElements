---
status: done
priority: medium
added: 2026-12-10
---
# Sindarosa Ash Maw balance measurement

Goal: measure arcade 1v1 full roster and 2v2 win rates with `ASH_MAW_ENABLED = true` and `ARCADE_AI_MAW_ON = true` (local flip in src/core/data/arcade-traps.ts and src/core/agents/scripted-ai/arcade-maw.ts, both reverted; `git diff HEAD -- src` empty). Measurement only: no retune, no baseline re-record, no SIM bump. Method copied from [morblass-rime-urchin-balance-measure](morblass-rime-urchin-balance-measure.md).

Result (measurement, 2026-12-10): verdict GO against the 5pp gate, in both 1v1 and 2v2.
- Arcade 1v1 full roster (24 heroes, 16 seeds) vs arcade-full-baseline: no hero moved more than 5pp. Sindarosa 55.0 -> 54.3 (-0.7pp). Largest: kindrel +1.3, nykra +0.8, curomo -0.8. Stalemates 2 -> 1, timeouts 0 -> 0. Melee vs ranged 44.5% -> 44.9%.
- Arcade 2v2 (8 seeds, `--seeds-2v2 8`) vs arcade-2v2-baseline: no hero beyond 5pp. Sindarosa 41.8 -> 44.0 (+2.2pp). Largest: abyssor -3.8, treenoc +3.2, kindrel -2.7, fiara +2.7. Stalemates 0 -> 0, timeouts 0 -> 0. Melee vs ranged 52.6% -> 51.1%.
- Control: the same 2v2 run with both flags off reproduces the baseline exactly (every hero +0.0pp), so the baseline is not stale and the moves above come from the flags.
- Caveat: 8-seed 2v2 is noise-prone (about 1pp per match); the abyssor -3.8 and treenoc +3.2 moves are within the gate but have no Maw link and are likely noise (unverified). Sindarosa's own 2v2 gain is +2.2pp, small.
- Gap: this measures the AI plus data flags together, not player-side feel. Remaining: flip both flags with SIM_VERSION bump and re-recorded goldens/baselines (a separate sim brief). Parent: ideas/brainstorm/signature-slot3-sindarosa.md.
