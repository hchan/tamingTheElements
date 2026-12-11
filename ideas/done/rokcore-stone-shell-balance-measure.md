---
status: done
priority: medium
added: 2026-12-10
---
# Rokcore Stone Shell balance measurement

Goal: measure arcade 1v1 full roster and 2v2 win rates with `STONE_SHELL_ENABLED = true` and `ARCADE_AI_SHELL_ON = true` (local flip in src/core/data/arcade-traps.ts and src/core/agents/scripted-ai/arcade-shell.ts, both reverted; `git diff HEAD -- src` empty). Measurement only: no retune, no baseline re-record, no SIM bump. Method copied from [morblass-rime-urchin-balance-measure](morblass-rime-urchin-balance-measure.md).

Result (measurement, 2026-12-10): verdict GO against the 5pp gate, in both 1v1 and 2v2.
- Arcade 1v1 full roster (24 heroes, 16 seeds) vs arcade-full-baseline: no hero moved more than 5pp. Rokcore 44.0 -> 47.6 (+3.6pp, the biggest move and the only one above 2pp; still below the field mean). Next: lavax -1.9, pax +1.4, abyssor +1.1, fiara -1.1, kindrel -1.1. Stalemates 2 -> 2, timeouts 0 -> 0. Melee vs ranged 44.5% -> 44.8%.
- Arcade 2v2 (8 seeds) vs arcade-2v2-baseline: no hero beyond 5pp. Rokcore 50.0 -> 50.5 (+0.5pp). Largest: echo -3.3, cyclonius +2.7, hyalia +2.7, treenoc -2.7, zephra -2.7. Stalemates 0 -> 0, timeouts 0 -> 0. Melee vs ranged 52.6% -> 51.9%.
- Control: the same 2v2 run with both flags off reproduces the baseline exactly (every hero +0.0pp, stalemates 0 -> 0), so the baseline is not stale and the moves above come from the flags.
- Note: 2v2 at 8 seeds is noisy (echo -3.3 is likely noise, no hero in the gate); none failed, so no 64-seed confirmation is owed.
- Gap: this measures the AI plus data flags together, not player-side feel. Remaining: flip both flags with SIM_VERSION bump and re-recorded goldens/baselines (a separate sim brief). Parent: ideas/brainstorm/signature-slot3-rokcore.md.
