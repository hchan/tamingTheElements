---
status: done
added: 2026-11-12
---
# Team pair-synergy table needs more seeds

`partners` at 24 seeds gives 40 to 160 matches per same-team pair (about 4 to 8 pp standard error). Run it at 200+ seeds (about 1 h a size), add
Wilson intervals and a per-pair residual after the two race effects (wispera, lavax), so real synergies stand out from the noise.

Source: [snag-trap-and-team-modes-findings.md](../in-progress/snag-trap-and-team-modes-findings.md) section 3.

## Findings (2026-11-28, measurement)

Tool: `tools/sim/summarize-partners.mts` now prints a 95 % Wilson interval, the additive expectation (0.5 + (eA-0.5) + (eB-0.5), e = on-roster win rate) and the residual per pair; maths in `tools/sim/pair-stats.ts`, test `tests/repo/pair-stats.test.ts`. Run: `snag-trap-teams.mts partners <2|3> 200`, 13 200 matches per size, legacy 12 races, random partners; 2v2 pairs have 360 to 425 games each, 3v3 pairs 1135 to 1254 (intervals about +-4.5 pp and +-2.7 pp). Raw output in the author's worktree `.scratch/pair-synergy/` (not committed).

- 2v2 (measurement): 21 of 66 pairs sit outside their 95 % interval (about 3 expected by chance), so real pair effects exist. Race effects dominate: on-roster win % ishimi 64.0, rokcore 61.2 ... pax 39.1 (spread 24.9 pp).
  - Synergy (residual): ishimi+pax +9.2 pp, cyclonius+ishimi +8.8, morblass+sindarosa +8.7, echo+ishimi +7.7, curomo+rokcore +6.7, fiara+wispera +6.5.
  - Anti-synergy: ishimi+morblass -11.3, treenoc+wispera -10.6, pax+wispera -9.8, pax+treenoc -7.8, cyclonius+wispera -7.3, fiara+lavax -7.0.
  - Raw best pair cyclonius+ishimi 75.7 %; worst pax+wispera 20.0 % (expected 29.8 %, so about a third of the gap is a pair effect).
- 3v3 (measurement): 11 of 66 outside the interval; residuals shrink to at most +4.4 (echo+ishimi) and -4.3 (cyclonius+echo). Race spread 21.6 pp (rokcore 63.2, ishimi 60.6 ... wispera 41.6). Every wispera pairing is 3 to 4 pp below expectation (curomo, cyclonius, treenoc, pax), consistent with her race effect being under-counted when she is the weak half.
- Standouts across both sizes: echo+ishimi (+7.7 and +4.4) and the wispera+x anti-synergies; fiara+wispera and fiara+lavax flip sign by role. Ishimi and rokcore remain the race-level outliers; pair effects are secondary.
- Caveats: the race effect includes the pair's own games (residual biased slightly toward 0); games are not independent across overlapping pairs, so the interval count is optimistic.
