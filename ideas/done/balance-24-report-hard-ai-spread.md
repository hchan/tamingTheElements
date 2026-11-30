---
status: done
added: 2026-11-28
---

# Balance outlier: hard-ai-spread (Hard AI 1v1 17.1-83.2, 2v2 25.5-79.9)

From [docs/BALANCE-24-REPORT.md](../../docs/BALANCE-24-REPORT.md) (seed 41, 8 seeds, SIM_VERSION 122, SE about 3.7 pp). Confirm with 16+ seeds on a second seed set before any change; a retune needs a SIM_VERSION bump and golden/baseline re-record with a stated reason.

- Size: S (re-measure) then M (retune).
- Owner-gated: no for the re-measure; yes for a change to a released hero.

## Verdict (re-measure, 2026-11-28, measurement)

Holds. The Hard-AI spread is real and not seed noise.

- Build: main `070550ba1`, SIM_VERSION as in the report (no src/core change). Command per cell:
  `tsx tools/sim/run-match.ts --tournament --json --ruleset arcade --roster full --team-size {1,2} --ai-level 5 --seeds 16 --seed 200`
  (seeds 200-215, the report used 41-48; 4416 matches per cell; per hero n = 368, SE about 2.6 pp; sides swap on odd seeds).
  Raw JSON in worktree `.scratch/balance-hard-ai/` (not committed).
- 1v1 Hard: 14.7 (quarrak) to 83.4 (pax); 18 of 24 heroes outside .40-.60 (report: 17.1-83.2, 23 of 24 outside).
  Top: pax 83.4, brazgor 80.7, wispera 79.9, echo 76.6, curomo 73.4, treenoc 73.1, ouroth 71.7.
  Bottom: quarrak 14.7, zephra 19.3, hyalia 19.6, sindarosa 23.1, cyclonius 23.4.
- 2v2 Hard: 30.2 (abyssor) to 80.4 (treenoc); 9 of 24 outside .35-.65 (report: 25.5-79.9, 22 of 24 outside).
  Top: treenoc 80.4, kindrel 77.4, curomo 77.2, vortigal 73.2. Bottom: abyssor 30.2, nykra 31.3, sindarosa 32.6, hyalia 33.2.
- Agreement with the report across the two seed sets: Pearson r = 0.98 (1v1), 0.97 (2v2); mean absolute per-hero difference 3.3 and 3.1 pp
  (about 1 SE of a 368-game cell, max 11.2 and 13.6 pp). Spread SD of hero win rate: 21.5 vs 22.4 (1v1), 15.9 vs 17.4 (2v2).
  The report's wide 2v2 band was partly noise (fewer heroes outside once SE halves), but the ordering is stable, so the extremes are structural.
- Interpretation: Hard (`--ai-level 5`) is a separate tuning surface from Normal (the report's Normal 1v1 values sit inside .40-.60);
  the ordering is stable across seeds, so it reflects how the level-5 agent plays each kit, not hero strength alone.
- Recommended action: no per-hero numeric retune from this evidence. Split into (1) an AI-level-5 behaviour review for the persistent
  1v1 extremes (quarrak, zephra, hyalia, sindarosa, cyclonius low; pax, brazgor, wispera, echo high), starting with whether the Hard
  agent mishandles those kits (tools/sim ability-usage / style-summary), and (2) only if Normal and player-facing balance are the goal,
  leave heroes alone. Any change needs a SIM_VERSION bump and golden/baseline re-record with a stated reason. Owner-gated for released heroes.
- Not done here: no second ai-level (4) point and no stalemate recount.

Progress (2026-11-28, ideas hygiene): 9952b390c shipped the re-measure verdict (spread is real, r=0.98). Remains: AI-level-5 behaviour review of the extreme heroes; no retune from this evidence.

Shipped: 9952b390c Merge Hard AI spread re-measure verdict (balance-24-report-hard-ai-spread)
