---
status: done
added: 2026-11-28
---

# Balance outlier: durrok (2v2 Normal 38.6)

From [docs/BALANCE-24-REPORT.md](../../docs/BALANCE-24-REPORT.md) (seed 41, 8 seeds, SIM_VERSION 122, SE about 3.7 pp). Confirm with 16+ seeds on a second seed set before any change; a retune needs a SIM_VERSION bump and golden/baseline re-record with a stated reason.

- Size: S (re-measure) then M (retune).
- Owner-gated: no for the re-measure; yes for a change to a released hero.

## Re-measure (2026-11-28)

**Measurement** (not an estimate), no src/core, data, golden or baseline change; `SIM_VERSION` 123 (the report was 122).
Command (through `tools/ci/cpu-slot.ts`, one sim process):
`tsx tools/sim/run-match.ts --tournament --json --ruleset arcade --roster full --team-size 2 --ai-level 3 --seeds 16 --seed 1001`
(second seed set 1001, 16 seeds, 276 pairings = 4416 matches, 0 draws, 0 timeouts for durrok; sides swap on odd seeds).
Per hero n = 23 x 16 = 368 games, SE = sqrt(.44 x .56 / 368) = 2.6 pp. Raw JSON stays in `.scratch/` (not committed).

| Run | Seeds | Games | Wins (draws half) | Win rate | SE |
|---|---|---|---|---|---|
| Report (seed 41) | 8 | 184 | 71 | 38.6 % | 3.6 pp |
| Re-measure (seed 1001) | 16 | 368 | 162 | **44.0 %** | 2.6 pp |
| Pooled | 24 | 552 | 233 | 42.2 % | 2.1 pp |

- Re-measure rank 20 of 24 (abyssor 59.5 top, morblass 34.2 bottom). Inside the standing 2v2 bound (.35-.65) and 1.0 pp under the 45 % band edge (0.4 SE).
- The two runs differ by 5.4 pp, 1.2 combined SE (4.4 pp): consistent with one true rate near 42 % plus sampling noise. The 38.6 reading was partly low luck.
- Per-opponent (durrok wins-losses, 16 games each): 0-16 vs echo, wispera, ouroth, vortigal; 1-15 quarrak; 2-14 treenoc; 3-13 umbrel; 4-12 rokcore, zephra. 15-1 vs abyssor, 15-1 vs lavax, 14-2 vs sindarosa, brazgor, glimmaw, 14-2... Lopsided pairings (partner-dependent, fixed 2v2 partner per race) drive the spread, not a uniform weakness.

**Verdict: noise (not a confirmed outlier).** Pooled 42.2 % is a mild low (1.3 SE under 45), within bounds, and the rank moved from 22 to 20. No retune warranted on this evidence.

Retune sketch (NOT applied, only if a later run keeps durrok under about 42 % across a third seed set): the 0-16 pairings (echo, wispera, ouroth, vortigal) are the target, so look at durrok's counter-play to ranged/evasive heroes (for example a small cooldown or range tweak on its main attack), not a flat stat bump; needs `SIM_VERSION` bump, golden and baseline re-record with a stated reason, and an owner decision as it is a released hero.

Shipped: re-measure only, 2026-11-28; closed as noise.
