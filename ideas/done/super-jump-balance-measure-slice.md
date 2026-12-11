---
status: done
priority: medium
added: 2026-12-10
---
# Super jump balance measurement

Goal: measure arcade 1v1 full roster and 2v2 win rates with the super jump leap and its dark AI flag on (local flip, reverted). Measurement only, no retune.

Result (measurement, 2026-12-10, local flip of SUPER_JUMP_ENABLED and ARCADE_AI_SUPER_JUMP_ON to true, reverted; no retune): verdict NO-GO.
- Arcade 1v1 full roster (24 heroes, 16 seeds) vs arcade-full-baseline: 11 of 24 moved beyond 5.0pp. Largest: lavax 54.6 -> 30.7 (-23.9pp), morblass 57.6 -> 37.5 (-20.1), umbrel 54.1 -> 70.9 (+16.8), quarrak 47.6 -> 63.9 (+16.3), hyalia 55.4 -> 71.1 (+15.7), rokcore 44.3 -> 29.9 (-14.4), fiara 51.4 -> 39.1 (-12.3), cyclonius 55.7 -> 44.0 (-11.7), ishimi 50.8 -> 61.7 (+10.9), abyssor +6.5, glimmaw +5.7. Outside 40-60%: lavax, rokcore, morblass, fiara (low); umbrel, hyalia, quarrak, ishimi (high). Stalemates 2 -> 3.
- Arcade 2v2 (8 seeds) vs arcade-2v2-baseline: 15 of 24 beyond 5.0pp (tolerance fail). Largest: umbrel +19.6, wispera +19.0, morblass -14.1, lavax -13.5, durrok -12.5, zephra +12.0, abyssor -10.9, echo +10.9. Team RR vs field 41.6% (report only).
Remaining: go-live needs retuning (leap reach, cooldown or AI use rate) and re-measure; then SIM_VERSION bump and baseline re-record. Parent: ideas/brainstorm/mvc-dash-roll-cancel.md.
