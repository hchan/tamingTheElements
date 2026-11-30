---
status: done
added: 2026-11-12
sim: maybe (AI first, kit data if weak; goldens/balance) | size: medium | blocked-by: none (investigation first)
---
# Lavax is the weakest team race

Lavax wins 20.6% (2v2) and 22.0% (3v3) of its rosters and its pairs sit at 6 to 20% (ishimi+lavax 6.3%, cyclonius+lavax 7.8%). Check whether the AI
plays lavax badly in teams (tag-in position, kit used only for the lead?) or the kit is weak without 1v1 spacing. Compare with its 1v1 rate.

Source: [snag-trap-and-team-modes-findings.md](../in-progress/snag-trap-and-team-modes-findings.md) section 3.

## Findings (2026-11-28, measurement only, SIM_VERSION 122, no src/core edits)

Harness: `tools/sim/snag-trap-teams.mts partners 2|3` (random partners, seeded, legacy 12 races), `pnpm sim:match --tournament --seeds 6` (1v1), `tools/sim/ability-usage.ts --seeds 2`. Raw output was in the worktree `.scratch/lavax/` (not committed).

Measurements:
- 1v1 round robin (6 seeds, 66 games per race): lavax 30/66 = 45.5%, rank 6 of 12 (mid-table; field 0 to 100%).
- 2v2 partners (6 seeds, 396 matches): lavax on-roster 59/132 = 44.7%, as lead 27/66 = 40.9%; field mean 50.0%. Lowest are pax 40%, fiara 42%.
- 3v3 partners (4 seeds, 264 matches): lavax on-roster 61/131 = 46.6%, as lead 20/44 = 45.5%; field mean 50.0%; lowest morblass 43%, wispera 42%, pax 42%.
- n per race is about 130, so the 95% interval is about +-8.5 pp: lavax is within noise of the field mean in both team sizes.
- Worst partner pairs in 2v2 (small n, 9 to 19 games, estimate only): lavax+sindarosa 0/10, ishimi+lavax 3/13, lavax+pax 3/12. Best: cyclonius 10/14, rokcore 10/13.
- Ability usage (1v1, 2 seeds): crimson-fire cast 1560 times (63 per match, flagged "overused"); fire-dance (buff) 3.3 per match, 34% uptime, rated ok.

Code reading: the scripted AI is hero-agnostic. Tag-in (`tagChoice`, `arcade-ai.ts`) fires on own HP only (below 350 pm, Hard 450, partner more than 250 pm healthier); no position, no foe state, no per-hero kit logic. Lavax is not singled out, so the old 20.6/22.0% was not an AI-in-teams defect; it most likely came from older balance and has since moved with balance passes (estimate: not bisected).

Conclusion: the weakness is no longer reproduced. Lavax is a mid-table 1v1 race (45.5%) and a slightly-below-mean team race (45 to 47%), the same gap as in 1v1.

Ranked proposal:
1. Close the idea as resolved; no change (no sim or golden impact).
2. Optional, low value: re-run with 20+ seeds (n about 400 per race) to pin lavax within +-5 pp; harness only.
3. Optional: lavax has a single damaging attack (crimson-fire) and a lightly used buff; a fire-dance buff or a tag-in AI tweak for buff users would change the sim (SIM_VERSION bump, goldens and baselines re-recorded, balance:compare). Not justified by the numbers.
4. Pair outliers (lavax+sindarosa 0/10, both fire, n small): check with 20 seeds before acting; a pairing question, not a lavax kit one.

Shipped: bf76b085f Merge Merge lavax-team-weakness-measure (lavax-team-weakness)
