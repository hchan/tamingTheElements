---
status: done
added: 2026-11-28
---

# Balance outlier: abyssor (2v2 Normal 63.0; 2v2 Hard 25.5)

From [docs/BALANCE-24-REPORT.md](../../docs/BALANCE-24-REPORT.md) (seed 41, 8 seeds, SIM_VERSION 122, SE about 3.7 pp). Confirm with 16+ seeds on a second seed set before any change; a retune needs a SIM_VERSION bump and golden/baseline re-record with a stated reason.

- Size: S (re-measure) then M (retune).
- Owner-gated: no for the re-measure; yes for a change to a released hero.

## Re-measure (2026-11-28)

Measurement (not estimate); no `src/core`/data/golden/baseline change, SIM_VERSION not bumped.
Command (through `tools/ci/cpu-slot.ts`, one sim process at a time), second seed set 141 (the report used 41), 16 seeds:
`tsx tools/sim/run-match.ts --tournament --json --ruleset arcade --roster full --team-size 2 --ai-level {3,5} --seeds 16 --seed 141`
(276 pairings x 16 = 4416 matches per cell; abyssor n = 23 x 16 = 368 games, SE about 2.4-2.6 pp; 0 draws for abyssor.)

| Cell | Report (seed 41, 8 seeds) | Re-measure (seed 141, 16 seeds) | SE | Rank of 24 |
|---|---|---|---|---|
| 2v2 Normal (ai 3) | 63.0 | 56.5 (208 W / 160 L) | 2.6 | 3 (kindrel 60.9, curomo 59.5) |
| 2v2 Hard (ai 5) | 25.5 | 29.9 (110 W / 258 L) | 2.4 | 21 (top kindrel 80.7; bottom lavax 28.3) |

- Normal: fell 6.5 pp and is back inside the standing 2v2 bounds (.35-.65); hero spread across all 24 is only sd 5.5 pp. Matchups: 16-0 vs echo and nykra, 0-16 vs durrok, 2-14 vs glimmaw. Verdict: **noise / mild strength, not an outlier needing a retune** (regression to the mean from a 63.0 first read).
- Hard: stayed low (25.5, then 29.9), but all of Hard is wide (hero sd 16.9 pp, heroes from about 28 to 81). Abyssor is about -1.2 sd, inside that spread. 0-16 vs treenoc, kindrel, vortigal. Verdict: **persistently weak on Hard, but a property of the Hard AI spread** ([balance-24-report-hard-ai-spread](../brainstorm/balance-24-report-hard-ai-spread.md)), not of this hero alone.

Overall verdict: **noise** for the Normal outlier claim; no hero retune now.

Retune sketch (not applied; only if the owner wants Hard parity): after the Hard-AI spread is addressed, re-run the Hard cell; if abyssor is still below 35 %, nudge its sustain on abyssor only (about +5 % HP or a shorter ability cooldown), bump SIM_VERSION, re-record goldens and baselines with the stated reason, and re-measure on a third seed set (for example 241).

Shipped: re-measure only (2026-11-28); closed as noise, no code change.
