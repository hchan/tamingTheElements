---
status: done
priority: medium
added: 2026-12-10
---
# Curomo Brine Leech balance measurement

Goal: measure arcade 1v1 full roster and 2v2 win rates with `BRINE_LEECH_ENABLED = true` and `ARCADE_AI_LEECH_ON = true` (local flips in src/core/data/arcade-traps.ts and src/core/agents/scripted-ai/arcade-leech.ts, reverted; `git diff main -- src` empty). Measurement only: no retune, no baseline re-record, no SIM bump. Method copied from [pax-tusks-balance-measure](pax-tusks-balance-measure.md).

Result (measurement, 2026-12-10): verdict NO-GO for flipping the flags as is, on the 2v2 gate only; 1v1 is a clear GO.
- Arcade 1v1 full roster (24 heroes, 16 seeds) vs arcade-full-baseline: Curomo 50.3 -> 51.1 (+0.8pp). No hero moved more than 5pp (largest: cyclonius -1.4, ishimi -1.1, curomo +0.8). Stalemates 2 -> 2, timeouts 0 -> 0. Gate passes.
- Arcade 2v2 (8 seeds) vs arcade-2v2-baseline: Curomo 48.9 -> 54.3 (+5.4pp, FAIL). Only hero beyond 5pp. Next largest: brazgor -2.2, lavax -2.2, umbrel -2.2, glimmaw +2.2. Stalemates 0 -> 0, timeouts 0 -> 0. Style melee vs ranged 52.6% -> 53.2%.
- Control: the same 2v2 run with both flags off reproduces the baseline exactly (every hero +0.0pp, stalemates 0, timeouts 0), so the baseline is NOT stale; the Curomo move comes from the flags. It is the leech owner, so unlike the Pax/zephra case it is plausibly real, but +5.4pp is only just over the gate at 8 seeds (about 5 matches of 93), so it may still be noise; unverified.
- Gap: `balance.ts` fixes seeds in ARCADE_2V2_PARAMS (8), with no CLI flag, so no 64-seed 2v2 rerun was done. A local seeds override (8x the cost, roughly 80+ min) decides whether +5.4pp is real before flipping.
- Note: two runs were killed by SIGTERM mid-way (cause unclear, likely overlapping shell commands) and rerun; reported numbers are from complete runs.
Remaining: 64-seed 2v2 confirmation (and a small retune if Curomo holds above +5pp), then flip with SIM_VERSION bump and re-recorded goldens/baselines. Parent: ideas/brainstorm/signature-slot3-curomo.md.
