---
status: done
priority: low
added: 2026-12-10
---

# Stun lockShare measure: Hard 1v1 and 2v2 (Normal and Hard), measurement only

Twin of ideas/brainstorm/stun-retune-snag-streak-levers.md; follows ideas/done/stun-lockshare-measure-slice.md. No sim change, no flags, no SIM_VERSION bump.

Tool change only: `tools/sim/stun-lock.ts` gained `--ai-level 1..5` (default 3, so the old numbers are unchanged) and `--per-race` (adds a `perRace` lockShare map;
a race is read from the team side, so 2v2 assumes a mono-race team). Test: tests/repo/stun-lock-cli.test.ts (bad level exits 2).

Measurements (`corepack pnpm exec tsx tools/sim/stun-lock.ts --roster released --seeds 2 [--team-size 2] --ai-level N`, 1104 matches each, Arcade, level 3 arena).
The 1v1 Normal row reproduces the earlier 0.1781 exactly.

| run | lockShare | longestRun (world / game) | hitsPerCombo | supersPerMatch | runP90 | meanRun |
| --- | --- | --- | --- | --- | --- | --- |
| 1v1 Normal (ai 3) | 0.1781 | 179 / 65 | 1.38 | 7.563 | 55 | 29.37 |
| 1v1 Hard (ai 5) | 0.1245 | 188 / 65 | 1.81 | 9.414 | 82 | 37.11 |
| 2v2 Normal (ai 3) | 0.1038 | 227 / 65 | 1.65 | 20.112 | 89 | 35.67 |
| 2v2 Hard (ai 5) | 0.0833 | 211 / 65 | 2.41 | 24.586 | 102 | 49.03 |

Top 5 heroes by lockShare:

- 1v1 Hard: kindrel .1739, ouroth .1699, abyssor .1664, echo .1458, pax .1403 (lowest sindarosa .0831, lavax .0862, morblass .0877).
- 2v2 Normal: treenoc .1215, pax .1202, cyclonius .1164, echo .1128, vortigal .1122 (lowest zephra .0833, fiara .0836, sindarosa .0846).
- 2v2 Hard: pax .0954, cyclonius .0945, glimmaw .0940, kindrel .0933, echo .0921 (lowest durrok .0724, nykra .0737, vortigal .0734).

Reading: Hard AI stuns less of the time than Normal (fewer, longer runs, more hits per combo); 2v2 is lower still (v119 reference was .1063 for 2v2 Normal, now .1038).
Game-tick longest run is 65 in every case. No numeric target exists, so no verdict.
