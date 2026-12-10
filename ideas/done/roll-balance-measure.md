---
status: done
priority: medium
added: 2026-12-10
---
# Roll balance measurement

Goal: measure arcade 1v1 full roster and 2v2 win rates with the roll on (local flip of `ROLL_ENABLED` and `ARCADE_AI_ROLL_ON` to true, reverted; no retune, no SIM_VERSION bump, no baseline re-record).

Result (measurement, 2026-12-10, roll cooldown and recovery as shipped): verdict NO-GO.
- Arcade 1v1 full roster (24 heroes) vs arcade-full-baseline: 3 of 24 moved beyond 5.0pp. Largest: ishimi 52.7 -> 38.9 (-13.8pp), rokcore 44.0 -> 50.0 (+6.0), quarrak 47.8 -> 42.4 (-5.4). Next: nykra +4.3, sindarosa -4.2, umbrel +4.4. Stalemates 2 -> 0. Ishimi falls below 40%.
- Arcade 2v2 (default roster) vs arcade-2v2-baseline: 6 of 24 beyond 5.0pp. Largest: quarrak -10.8, morblass -10.3, ishimi +8.7, nykra +5.9, cyclonius +5.5, vortigal -5.4. Caveat: mvc-roll-cross-slice found this 2v2 baseline already stale with the roll off (brazgor, kindrel, wispera), so some of this movement is not the roll; re-record the baseline on main first and re-measure.
- `--roster full` is 1v1 only (balance.ts refuses it with `--team-size 2`).
Remaining: retune roll cooldown/recovery (ishimi, quarrak) after the 2v2 baseline is refreshed, re-measure, then go-live. Parent: ideas/brainstorm/mvc-dash-roll-cancel.md.
