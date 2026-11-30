---
status: done
added: 2026-11-28
---

# Balance outlier: treenoc (1v1 Normal 44.6; Hard 71.7 and 79.9)

From [docs/BALANCE-24-REPORT.md](../../docs/BALANCE-24-REPORT.md) (seed 41, 8 seeds, SIM_VERSION 122, SE about 3.7 pp). Confirm with 16+ seeds on a second seed set before any change; a retune needs a SIM_VERSION bump and golden/baseline re-record with a stated reason.

- Size: S (re-measure) then M (retune).
- Owner-gated: no for the re-measure; yes for a change to a released hero.

## Verdict (re-measure, 2026-11-28; measurement, no sim/data change)

- Build: main `a2377e665`, same SIM_VERSION as the report. Seeds 101..116 (16 seeds; report used 41..48, disjoint), `--ruleset arcade --roster full --ai-level {3,5} --team-size {1,2}`.
- Command per pairing, treenoc vs each of the 23 others (n = 23 x 16 = 368 games per cell, sides swapped on odd seeds):
  `tsx tools/sim/run-match.ts --a treenoc --b <hero> --json --ruleset arcade --roster full --team-size T --ai-level L --seeds 16 --seed 101` (script `.scratch/balance-treenoc/run.sh`, not committed). Caveat: pairing mode, not the tournament runner; 2v2 partner handling follows runPairing and was not checked against the tournament's fixed partner.

| Cell | Report (8 seeds) | Re-measure (16 seeds) | W-L-D | SE |
|---|---|---|---|---|
| 1v1 Normal | 44.6 | 45.9 | 169-199-0 | 2.6 pp |
| 2v2 Normal | 45.1 | 47.1 | 173-194-1 | 2.6 pp |
| 1v1 Hard | 71.7 | 73.9 | 272-96-0 | 2.3 pp |
| 2v2 Hard | 79.9 | 82.3 | 302-64-2 | 2.0 pp |

- Normal: 45.9 and 47.1 are within 1.6 SE of 50 and inside the standing bounds (1v1 .40-.60, 2v2 .35-.65): noise-level, not an outlier.
- Hard: the high rate reproduces on fresh seeds (73.9, 82.3, both many SE above 50). It is a Hard-AI effect, and the report already shows Hard as a separate wide tuning surface (hyalia 17 to pax 83), so treenoc is one of many there.
- Recommended action: no retune of treenoc. Close the Normal outlier. Handle the Hard spread in [balance-24-report-hard-ai-spread](balance-24-report-hard-ai-spread.md) (AI-level tuning, not hero stats).

Shipped: 7757bceb2 Merge Treenoc balance re-measure verdict (balance-24-report-treenoc)
