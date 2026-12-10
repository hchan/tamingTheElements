---
status: idea
added: 2026-11-28
sim: yes
blocked-by: nightly pushed + SIM_VERSION work
priority: medium
---

# Hard-AI spread: Hard (ai-level 5) win rates are wide for nearly all heroes

Groups the Hard-AI findings from five re-measures (all measurement only, Arcade, roster full, scripted vs scripted; numbers copied from the sources, none invented).

| Hero | Mode | Difficulty | Win rate % | Seeds |
|---|---|---|---|---|
| abyssor | 2v2 | Hard | 25.5 (report) | 41, 8 seeds |
| abyssor | 2v2 | Hard | 29.9 (rank 21; field top kindrel 80.7, bottom lavax 28.3; hero sd 16.9 pp) | 141, 16 seeds |
| kindrel | 1v1 | Hard | 52.7 (report) / 50.3 (rank 12) / 51.1 pooled | 41 (8) / 1001 (16) |
| kindrel | 2v2 | Hard | 77.2 (report) / 80.7 (rank 2) / 79.5 pooled | 41 (8) / 1001 (16) |
| ishimi | 1v1 | Hard | 32.1 (report) / 38.0 (rank 16) | 41 (8) / 1001 (16) |
| ishimi | 2v2 | Hard | 62.5 (report) / 60.1 (rank 7) | 41 (8) / 1001 (16) |
| echo | 1v1 | Hard | 77.7 / 79.1 / 78.4 pooled | 201 / 301, 16 each |
| echo | 2v2 | Hard | 51.1 / 51.6 / 51.4 pooled | 201 / 301, 16 each |
| pax | 1v1 | Hard | 85.1 / 84.5 / 84.8 pooled | 201 / 301, 16 each |
| pax | 2v2 | Hard | 57.1 / 52.4 / 54.8 pooled | 201 / 301, 16 each |

Kindrel's own table gives a field range of 27.7 to 82.1 on 2v2 Hard. Standard errors are about 1.8 to 2.6 pp per cell.

## Conclusion

- The Normal-difficulty outliers (abyssor 63.0, kindrel 59.8, ishimi 40.8, echo and pax 2v2) were noise: they regressed toward 50 on a second seed set.
- Hard-AI spread is wide for nearly all heroes (about 28 to 82 on 2v2). Hard cells also swing by hero between seed sets (ishimi note). It is a property of the Hard tuning surface, not of single heroes, so no per-hero retune was made.
- Strongest signal: 1v1 Hard echo 78.4 and pax 84.8, against 51.0 and 49.1 at 1v1 Normal. Likely the level-5 AI uses these kits far better than the kits it faces; unconfirmed.

## Proposal

1. S: measure 1v1 and 2v2 Hard for all 24 heroes on two seed sets (16 seeds each, `tools/sim/run-match.ts --tournament --json --ruleset arcade --roster full --team-size {1,2} --ai-level 5`), report spread (sd, min, max) and which heroes the AI over- or under-plays. No sim change.
2. M: AI pass on level 5 (hero-specific ability use, not hero stats), bump SIM_VERSION, re-record goldens and baselines with a stated reason, re-measure. Owner-gated where it touches released heroes.

Size: S then M. Blocked until the nightly has pushed and the SIM_VERSION work is settled.

## Sources

- [balance-24-report-abyssor](../done/balance-24-report-abyssor.md)
- [balance-24-report-kindrel](../done/balance-24-report-kindrel.md)
- [balance-24-report-ishimi](../done/balance-24-report-ishimi.md)
- [balance-2v2-echo-pax-r37](../done/balance-2v2-echo-pax-r37.md)
- [balance-1v1-hard-echo-pax-high](../done/balance-1v1-hard-echo-pax-high.md)

## Remaining

Done: [hard-ai-ease-flag-slice](../done/hard-ai-ease-flag-slice.md) added the dark `ARCADE_AI_HARD_EASE_ON` flag (reflex 600, floor 250, estimates). Remaining: measure with the flag on, tune the row, owner decision to turn it on (SIM bump and re-record then).

Measured 2026-12-10 ([hard-ai-ease-measure-slice](../done/hard-ai-ease-measure-slice.md)): `ARCADE_AI_HARD_EASE_ON` has NO effect worth shipping. Arcade 1v1, full roster (24), `--ai-level 4` (levels 4 and 5 are the same Hard row), 16 seeds x seed sets 1001 and 2001 (4416 matches per run, per-hero win rate averaged over both sets; measurement). Flag OFF: sd 23.69 pp, min 12.8 (quarrak), max 86.2 (echo), echo 86.2, pax 84.4, ishimi 39.0. Flag ON: sd 22.99 pp, min 11.5 (quarrak), max 85.0 (echo), echo 85.0, pax 84.5, ishimi 38.2. sd change 0.70 pp, standard error of the difference about 4.9 pp (sd of 24 heroes, SE = sd/sqrt(2(n-1)) each; estimate), z 0.14. Normal (level 3) reference: sd 3.94, range 42.4 to 57.2. Almost every hero sits outside its Normal band in both runs. Verdict NO-GO: the spread did not shrink by more than 2 SE. The ease row (reflex 600, floor 250) is too small a lever; the spread needs the hero-specific AI pass (Proposal step 2). Flag stays off.
