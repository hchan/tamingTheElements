---
status: in-progress
added: 2026-11-27
source: qa-r48-findings.md (#14)
---

# Confirm intended life asymmetry between heroes

QA r48 saw hero life totals differ by a lot: 2v2 Echo 438 vs Morblass 359; phone 1v1 Wispera 795 vs Fiara 547. The picker now shows life scaled (r48 triage), so players can see it, but nobody has confirmed the gap is intended.

Next step: a balance check (`pnpm balance:compare`, data in `src/core/data`) and an owner or designer decision: keep the asymmetry (and say so in the picker), or set the life pools to equal values. Any data change needs a stated reason and a golden or baseline re-record.

## Findings (2026-11-28, measure only; no src/core, golden or baseline change)

Method: life as the sim spawns it (`match.ts`: `floor(maxHealth * arcadeLifePm / 1000)`, then the size life factor for giants), computed with `.scratch/life-asymmetry-confirm/life.ts` from `src/core/data` and `src/core/sim/arcade-numbers.ts`. Win rates are the recorded baselines `tests/fixtures/balance/arcade-full-baseline.json` (all 24, 1v1) and `arcade-2v2-baseline.json` (MEASUREMENT: recorded files, no new tournament run). "2v2 life" is the per-hero pool at roster size 2.

| Hero | data maxHealth | 1v1 life | 2v2 life | 1v1 win rate | 2v2 win rate |
|---|---|---|---|---|---|
| brazgor | 150 | 1131 | 553 | .465 | .538 |
| abyssor | 140 | 1049 | 661 | .484 | .527 |
| ouroth | 130 | 950 | 620 | .476 | .587 |
| vortigal | 115 | 928 | 726 | .520 | .440 |
| umbrel | 100 | 866 | 742 | .543 | .527 |
| echo | 100 | 826 | 660 | .486 | .467 |
| pax | 150 | 807 | 572 | .505 | .451 |
| wispera | 100 | 802 | 602 | .516 | .527 |
| durrok | 120 | 722 | 523 | .486 | .435 |
| quarrak | 140 | 698 | 566 | .465 | .435 |
| ishimi | 100 | 693 | 657 | .465 | .473 |
| hyalia | 99 | 689 | 578 | .512 | .486 |
| nykra | 100 | 653 | 467 | .495 | .543 |
| glimmaw | 95 | 653 | 509 | .542 | .601 |
| curomo | 100 | 623 | 593 | .462 | .505 |
| treenoc | 90 | 565 | 560 | .459 | .522 |
| fiara | 130 | 550 | 457 | .454 | .522 |
| kindrel | 85 | 550 | 491 | .519 | .543 |
| cyclonius | 100 | 489 | 619 | .484 | .516 |
| zephra | 75 | 374 | 446 | .526 | .440 |
| lavax | 100 | 368 | 395 | .530 | .500 |
| morblass | 100 | 360 | 394 | .576 | .424 |
| rokcore | 120 | 310 | 324 | .519 | .533 |
| sindarosa | 100 | 270 | 294 | .511 | .457 |

Spread: 1v1 life 270 to 1131 (4.19x); 2v2 life 294 to 742 (2.52x). Win rates stay inside .454 to .576 (1v1).

Correlation (n = 24, Pearson): 1v1 life vs 1v1 win rate -0.34; 2v2 life vs 2v2 win rate +0.07; data maxHealth vs 1v1 win rate -0.40. So life does not buy wins: the asymmetry is the outcome of per-hero `hpPm` (`ARCADE_RACE_NUMBERS`) retunes that were fitted to flatten win rates (each row's comment cites the win rate that triggered it). High-life heroes (Brazgor, Abyssor, Ouroth, Quarrak) are the low-damage or slow ones; low-life heroes (Sindarosa, Rokcore, Morblass, Lavax) carry more damage or defence elsewhere. Life is a balancing knob, not a power ranking.

Caveats: QA r48 quoted Echo 438 vs Morblass 359 (2v2) and Wispera 795 vs Fiara 547 (phone 1v1); today's numbers differ (Echo 660 and Morblass 394 at 2v2; Wispera 802 and Fiara 550 at 1v1) because the pools were retuned since (SIM_VERSION 118 to 122). The 2v2 baseline uses a fixed partner per race, so the 2v2 column is per lead hero only.

### Ranked recommendation

1. Keep the asymmetry and say so in the picker (cheap, no sim change): the data show equal life would break the fitted win rates, and the correlation is weak or negative. Suggested wording: show the life figure as a bar on a shared scale with a short note "life pools differ by hero and are balanced against damage". Needs no SIM_VERSION bump (UI only); the picker already shows the scaled value (`roster-view.ts`).
2. Equalise life (not recommended): would need new per-hero damage and cooldown refits, a SIM_VERSION bump, and re-recorded goldens and balance baselines. Filed as a follow-up idea only: `ideas/brainstorm/life-equalise-optional.md`.
3. Narrow the extremes only (e.g. lift Sindarosa and Rokcore, which sit near 300 in 1v1, toward 450) if playtesters find one-hit feel unfair: same SIM_VERSION cost as 2, smaller blast radius; folded into the follow-up.
