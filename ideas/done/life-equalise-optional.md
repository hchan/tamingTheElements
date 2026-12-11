---
status: done
added: 2026-11-28
source: ideas/brainstorm/life-asymmetry-confirm.md
priority: medium
---

# Optionally narrow the hero life spread (needs SIM_VERSION bump)

Arcade 1v1 life runs 270 (Sindarosa) to 1131 (Brazgor), 4.19x; win rates are flat (.454 to .576) and uncorrelated with life (r -0.34), so the spread is deliberate balancing, not a bug. Recommendation was to keep it and explain it in the picker.

Only if playtesters still dislike the extremes: pull the bottom four (Sindarosa, Rokcore, Morblass, Lavax, all under 370) and top two (Brazgor, Abyssor) toward the middle via `ARCADE_RACE_NUMBERS` hpPm, refitting damage to keep win rates within .45 to .55.

Cost: SIM_VERSION bump, golden and Arcade balance baseline re-records (1v1, 2v2, full) with a stated reason, size-aware fit (`sizeLifePm`). Do not start while the sim claim is held by another builder.

## Closed 2026-12-08

Closed by the sim planner review: stale or superseded (morblass folds into arcade-2v2-life-refit-after-stun-v124; life-equalise is the owner's call and its numbers predate v120; the ouroth coil case is moot once hero push-apart lands).
