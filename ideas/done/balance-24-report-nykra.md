---
status: done
added: 2026-11-28
---

# Balance outlier: nykra (2v2 Normal 56.0)

From [docs/BALANCE-24-REPORT.md](../../docs/BALANCE-24-REPORT.md) (seed 41, 8 seeds, SIM_VERSION 122, SE about 3.7 pp). Confirm with 16+ seeds on a second seed set before any change; a retune needs a SIM_VERSION bump and golden/baseline re-record with a stated reason.

- Size: S (re-measure) then M (retune).
- Owner-gated: no for the re-measure; yes for a change to a released hero.

## Verdict (re-measure, 2026-11-28, SIM_VERSION 123)

Measurement, not retune. Method: nykra vs each of the 23 other heroes (`--roster full`, arcade, scripted vs scripted, fixed partner per race,
sides swapped on odd seeds), 16 seeds per pairing = 368 games per run, via `runPairing` from `tools/sim/run-match.ts` (scratch script, not committed;
same options as `sim:match --tournament`). Two fresh seed sets, 201 and 301 (the report used 41). Per run SE about 2.6 pp; pooled n = 736, SE about 1.8 pp.

| Mode | seed 201 | seed 301 | pooled | report (seed 41, n=184) |
|---|---|---|---|---|
| 1v1 Normal | 51.6 | 52.7 | 52.2 | 48.4 |
| 2v2 Normal | 54.9 | 53.3 | 54.1 | 56.0 |
| 1v1 Hard | 58.2 | 60.2 | 59.2 | 58.4 |
| 2v2 Hard | 35.9 | 36.8 | 36.4 | 37.5 |

- Calibration: re-running the report's cell (2v2 Normal, seed 41 x 8) this way gave 52.7, not 56.0. Main is now SIM_VERSION 123 (report: 122) and per-pairing seeding may differ from the tournament run, so absolute values are comparable only within this table.
- Outlier flagged in the report (2v2 Normal 56.0): does not hold as an outlier. Pooled 54.1 +/- 1.8 is inside 45-55 and well inside the standing 2v2 bound .35-.65 (BALANCE.md R5); it is about 2.3 SE above 50, a mild plus at most.
- Hard modes are stable across all three seed sets (1v1 Hard about 59, 2v2 Hard about 36) but Hard is a separate, already wide tuning surface (see the report); no nykra-specific signal.
- Recommended action: none. No retune, no SIM_VERSION bump. Close this idea as "noise / within bounds"; revisit only if a later full 16-seed tournament puts 2v2 Normal above 58.

Shipped: 9850c2713 2026-11-28 (verdict: within bounds, no retune).
