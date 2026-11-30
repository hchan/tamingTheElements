---
status: done
added: 2026-11-28
---

# Balance outlier: morblass (2v2 Normal 36.4; 1v1 Hard 39.1)

From [docs/BALANCE-24-REPORT.md](../../docs/BALANCE-24-REPORT.md) (seed 41, 8 seeds, SIM_VERSION 122, SE about 3.7 pp). Confirm with 16+ seeds on a second seed set before any change; a retune needs a SIM_VERSION bump and golden/baseline re-record with a stated reason.

- Size: S (re-measure) then M (retune).
- Owner-gated: no for the re-measure; yes for a change to a released hero.

## Verdict (re-measure, 2026-11-28, measurement; no src/core, golden or baseline change)

- Build: main `a2377e665`. Same modes as the report (`--ruleset arcade --roster full`, scripted vs scripted, sides swapped on odd seeds, Normal = ai-level 3, Hard = ai-level 5, 2v2 fixed partners via the full roster). Harness: `runPairing` from `tools/sim/run-match.ts`, morblass vs each of the other 23 heroes (per-hero cells only, not the full tournament), 16 seeds per pairing from seed 201 and again from seed 301 (the report used 41..48; no overlap). Script was scratch-only (`.scratch/bm/m.ts`); raw lines in `~/claudetmp/progress/balance-morblass.log`.
- n = 368 games per seed set per cell, 736 pooled; SE about 1.8 pp pooled (binomial, draws 0 in every cell).

| Cell | Report (n=184, SE 3.7) | Seeds 201 | Seeds 301 | Pooled (n=736) |
|---|---|---|---|---|
| 1v1 Normal | 49.5 | 51.1 | 49.2 | 50.2 +- 1.8 |
| 2v2 Normal | 36.4 | 34.8 | 31.8 | 33.3 +- 1.7 |
| 1v1 Hard | 39.1 | 42.1 | 37.2 | 39.7 +- 1.8 |
| 2v2 Hard | 35.3 | 31.8 | 31.3 | 31.6 +- 1.7 |

- The outlier holds: 2v2 Normal (33.3, about 10 SE under 50) and both Hard cells (39.7, 31.6) are low in all three seed sets; 1v1 Normal is fine at 50.2. 2v2 is consistently worse than 1v1 (about 17 pp at Normal), so the weakness is team play (the fixed partner or tag-in), not the 1v1 kit.
- 1v1 shape is lopsided, not weak overall: morblass goes 0-16 or 1-15 against pax, treenoc, umbrel, echo, rokcore and (Hard) curomo, and 16-0 against cyclonius, lavax, sindarosa, zephra.
- Recommended action: no retune yet. Next S step: check the 2v2 partner assigned to morblass (partner offset n/2 in the full roster) and whether a different partner moves 2v2 Normal above 40; if the partner explains it, fix the pairing, not the hero. Only if morblass stays under 40 with neutral partners is an M retune (SIM_VERSION bump, golden/baseline re-record with a stated reason, owner-gated) justified.

Progress (2026-11-28, ideas hygiene): 07f54025c shipped the re-measure verdict (outlier holds, team play weak). Remains: check the 2v2 partner assignment; retune (M, owner-gated) only if still under 40 with neutral partners.

Shipped: 07f54025c Merge Morblass balance re-measure verdict (balance-24-report-morblass)
