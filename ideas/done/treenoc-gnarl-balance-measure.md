---
status: done
priority: low
added: 2026-12-08
---
# Treenoc Gnarlroot balance measurement

Goal: measure arcade 1v1 full roster and 2v2 win rates with `GNARLROOT_ENABLED` on (local flip in src/core/data/arcade-traps.ts, reverted; `git diff main -- src` empty). Measurement only: no retune, no baseline re-record, no SIM bump.

Result (measurement, 2026-12-10): verdict GO on balance. Flipping the flag moves no hero beyond tolerance in 1v1 and nobody beyond noise in 2v2 once the seed count is raised; Treenoc gains a little, which suits a hero below 50%. The flip itself still needs the SIM_VERSION bump and re-recorded goldens and baselines (parent list).
- Arcade 1v1 full roster (24 heroes, 16 seeds) vs arcade-full-baseline: compare exit 0, no hero beyond 5.0pp. Treenoc 41.3 -> 44.0 (+2.7pp), the largest move; next lavax -1.1, brazgor -0.8, quarrak -0.8, rokcore +0.8, zephra +0.8. Every other hero within 0.6pp. Stalemates 2 -> 2, timeouts 0 -> 0 (the sapling did not add stalemates in 1v1). Style finding unchanged (top 6 all one style, report only).
- Arcade 2v2 (8 seeds) vs arcade-2v2-baseline: compare exit 1, one hero beyond 5.0pp: vortigal 51.1 -> 45.1 (-6.0pp). Treenoc 48.4 -> 52.7 (+4.3pp); next largest cyclonius +2.2, abyssor +2.2, wispera +2.2. Stalemates 0 -> 0, timeouts 0 -> 0.
- Arcade 2v2 at 64 seeds (17664 matches each), flag on vs flag off in the same tree, to separate noise: vortigal on-off is -1.0pp (the -6.0 was 8-seed noise). Treenoc on-off +2.9pp (47.8 -> 50.7). Largest other on-off moves: curomo -1.3, kindrel -1.3, brazgor -0.8, ishimi -0.8, cyclonius +0.8. No hero moves 5pp from the flag. Stalemates: 1 with the flag on, 0 off, of 17664 (baseline 0): the sapling does not cause stalemate loops.
- The 2v2 baseline is stale flag-off: flag off at 64 seeds already differs from arcade-2v2-baseline by 5.4pp for zephra (48.9 -> 54.3) and -4.5 for quarrak, -4.1 pax, -2.9 durrok. So 64-seed flag-on vs baseline shows zephra +5.9 and quarrak -5.1, both mostly baseline drift or 8-seed noise, not Gnarlroot. Re-record the 2v2 baseline (with a stated reason) before the flip.
- Treenoc win rates: 1v1 41.3 -> 44.0 (+2.7pp), 2v2 8 seeds 48.4 -> 52.7, 2v2 64 seeds 47.8 -> 50.7 (flag-off to flag-on).
- Note: a first attempt was killed by SIGTERM (exit 143, another session's process cleanup); rerun cleanly, results above are the rerun.
Remaining: flag flip with SIM_VERSION bump, re-recorded goldens and baselines, true lingers memory, painter, AI rule, Help text. Parent: [signature-slot3-treenoc](../brainstorm/signature-slot3-treenoc.md).
