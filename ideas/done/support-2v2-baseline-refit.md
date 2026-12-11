---
status: done
priority: low
added: 2026-12-08
---

# Support 2v2 baseline refit

Decision (a): re-record `tests/fixtures/balance/arcade-2v2-baseline.json` (`balance:record --ruleset arcade --team-size 2`), no sim change, no SIM_VERSION bump (main stays 148).

Reason: the baseline predates SIM 142 (bench heal) and 143 (entry boost), which moved 2v2.

Before (compare on main, 2v2, 8 seeds, 2208 matches): brazgor 51.6 -> 58.7% (+7.1pp), kindrel 53.3 -> 47.3% (-6.0pp), wispera 62.5 -> 56.5% (-6.0pp), curomo +4.8pp, treenoc +4.9pp; stalemates 1 -> 1, timeouts 0.

Absolute check: current 2v2 range 39.7% (sindarosa, was 40.2% in the old baseline, not a support hero change) to 58.7% (brazgor). The repo 2v2 band is the fun-gate band in `tools/ci/fun-gates.json` (worst race at least 15%, best at most 85%): all 24 heroes inside, so no support retune. Wispera's old 62.5% is now 56.5%, i.e. the support changes moved 2v2 toward the middle.

After: `balance:compare --ruleset arcade --team-size 2` reports +0.0pp for every hero.

Note (coordinator, after merge): main's versus-local-closer-start (SIM 149) re-recorded the Arcade 2v2 baseline after the support slices, so this branch kept main's baseline file and ships only the measurement and the band check above.
