---
status: done
priority: low
added: 2026-12-10
---

# Weather effects go-live measurement (weather-effects-golive-measure-slice)

Goal: measure `WEATHER_EFFECTS_ENABLED` on (rain burn trim, wind projectile drift) against the committed baselines. No retune, flag default stays off.

Method (measurement, 2026-12-10): temporary uncommitted edit made the flag `true` and set `withWeather: true` in the Arcade tournament flags (`tools/sim/run-match-sim.ts`), then `pnpm balance:compare --ruleset arcade --roster full` (24 heroes, 1v1, 16 seeds per pairing) and `--ruleset arcade --team-size 2` (8 seeds). Edits reverted, tree clean.

Result (measurement):
- 1v1, all 24 heroes: range 41.3% (treenoc) to 57.9% (morblass), inside 40-60. Largest move vs full baseline ishimi +2.5pp (50.8 -> 53.3), then sindarosa +1.3, zephra +1.1, cyclonius -1.1, vortigal -1.1. Stalemates 2 -> 2, timeouts 0.
- 2v2: largest moves echo +3.8pp, brazgor -3.8pp, hyalia -3.2pp, nykra +2.7pp; all under 5.0pp. Stalemates 0, timeouts 0. Lowest hero 40.2% (cyclonius), highest 56.5%.

Verdict: GO (balance only). Remaining for go-live: Help/guide update, SIM_VERSION bump and golden re-record with a stated reason when the flag default flips (not done here).
