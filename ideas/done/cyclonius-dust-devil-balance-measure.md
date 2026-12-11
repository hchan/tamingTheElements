---
status: done
priority: medium
added: 2026-12-10
---
# Cyclonius Dust Devil balance measurement

Goal: measure arcade win rates with `DUST_DEVIL_ENABLED = true` and `ARCADE_AI_DEVIL_ON = true` (local flips in src/core/data/arcade-traps.ts and src/core/agents/scripted-ai/arcade-devil.ts, reverted; `git diff HEAD -- src` empty). Measurement only: no retune, no baseline re-record, no SIM bump.

Result (measurement, 2026-12-10): verdict NO-GO as is, on the 2v2 gate; 1v1 not measured (see gap).
- Arcade 2v2 (8 seeds) vs arcade-2v2-baseline, both flags on: nykra 45.7 -> 51.6 (+5.9pp, FAIL). Other moves: cyclonius 40.2 -> 43.5 (+3.3), sindarosa +2.8, ishimi -2.8, hyalia +2.7, fiara -2.2, morblass -2.2; all others within 1.6pp. Stalemates 0 -> 0, timeouts 0 -> 0. Style melee vs ranged 52.6% -> 52.3%.
- Control: the same 2v2 run with both flags off reproduces the baseline exactly (every hero +0.0pp, stalemates 0, timeouts 0), so the baseline is not stale and the nykra move comes from the flags. Nykra has no Devil link, so at 8 seeds it may be noise (unverified); the 2v2 seeds are fixed in ARCADE_2V2_PARAMS with no CLI flag.
- Cyclonius itself gains only +3.3pp, inside the 5pp gate.
- Gap: the arcade 1v1 full-roster run (16 seeds, `--ruleset arcade --roster full`) was not completed: the first attempt was killed (exit 143) and the rerun was stopped on the coordinator's request to finish. No 1v1 numbers, so no 1v1 verdict.
Remaining: 1v1 full-roster run, 64-seed 2v2 check of nykra, then flip with SIM_VERSION bump and re-recorded goldens/baselines. Parent: ideas/brainstorm/signature-slot3-cyclonius.md.
