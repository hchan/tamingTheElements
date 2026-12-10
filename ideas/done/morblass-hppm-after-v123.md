---
status: done
added: 2026-11-28
priority: medium
---

# Morblass hpPm after v123 (1v1 outside 45-55 %)

Measured by `balance:compare --ruleset arcade` at SIM_VERSION 123 (weather-secondary-effects, unchanged by it): morblass 57.6 % in 1v1, the only hero above 55 %; every other 1v1 hero is 45.1-54.3 % (ouroth 45.1, fiara 45.7 near the floor). 2v2 (small fixed sample, chaotic after any change) shows echo 42.4, sindarosa 41.8, quarrak 42.9, zephra 42.9, glimmaw 60.1, kindrel 58.7.

Follow-up: a morblass `hpPm` (life) row retune as its own slice and bump, with exact `ARCADE_2V2_LIFE_PM` offsets (v120 pattern). v122 found life a weak lever (-8 % life moved it -0.8 pp), so measure two blocks before choosing. Not done in v123.

## Closed 2026-12-08

Closed by the sim planner review: stale or superseded (morblass folds into arcade-2v2-life-refit-after-stun-v124; life-equalise is the owner's call and its numbers predate v120; the ouroth coil case is moot once hero push-apart lands).
