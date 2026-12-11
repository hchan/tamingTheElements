---
status: done
priority: medium
added: 2026-12-10
---
# Pax Grave Tusks balance measurement

Goal: measure arcade 1v1 full roster and 2v2 win rates with `GRAVE_TUSKS_ENABLED = true` (local flip in src/core/data/arcade-traps.ts, reverted; `git diff main -- src` empty). Measurement only: no retune, no baseline re-record, no SIM bump. The general trap AI already plants slot 3, so no new AI rule was needed.

Result (measurement, 2026-12-10): verdict NO-GO for flipping the flag as is, on the 2v2 gate only; 1v1 is a clear GO.
- Arcade 1v1 full roster (24 heroes, 16 seeds) vs arcade-full-baseline: Pax 44.3 -> 42.7 (-1.6pp). No hero moved more than 5pp (largest: rokcore -1.6, nykra +1.3, fiara +1.0). Stalemates 2 -> 2, timeouts 0 -> 0. Gate passes.
- Arcade 2v2 (8 seeds) vs arcade-2v2-baseline: Pax 54.3 -> 51.6 (-2.7pp). Only hero beyond 5pp: zephra 48.9 -> 58.2 (+9.3pp, FAIL). Next largest: morblass -1.6, treenoc -1.7. Stalemates 0 -> 0, timeouts 0 -> 0. Style melee vs ranged 52.6% -> 51.6%.
- Control: the same 2v2 run with the flag off reproduces the baseline exactly (every hero +0.0pp), so the 2v2 baseline is NOT stale; the zephra move comes from the flag. Zephra has no Pax link, so at 8 seeds it is most likely noise (one or two matches swing a hero by about 1pp each); unverified.
- Gap: `balance.ts` fixes seeds in ARCADE_2V2_PARAMS (8), with no CLI flag, so the 64-seed 2v2 rerun asked for was not run. A 64-seed zephra check (local seeds override, 8x the cost, roughly 80+ min) decides whether the 2v2 fail is real before flipping.
Remaining: 64-seed 2v2 confirmation, then flip with SIM_VERSION bump and re-recorded goldens/baselines. Parent: ideas/brainstorm/signature-slot3-pax.md.
