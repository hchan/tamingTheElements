---
status: done
priority: low
added: 2026-12-23
class: balance
size: S
---
# Echo chime 9/800: 64-seed 2v2 measure

## Problem

The 16-seed 2v2 run (echo-chime-remeasure-9-800-8-700, on branch commit 4a3624ad26) put 9/800 at Quarrak +5.5 pp, marginal. A 64-seed 2v2 run is required before any flag flip.

## Proposed fix

Measurement only. Scratch copies under `.scratch/echo64/{a,off}` (a = 9/800 with the three chime flags on, off = untouched), `--ruleset arcade --team-size 2 --seeds-2v2 64`, through cpu-slot. Bar: no hero moves 5 pp or more, 0 stalemates and timeouts.

## Test

## Outcome

Measured 2026-12-23 on main fdd8b4c0e (SIM_VERSION 174), no src/core edit: scratch copies `.scratch/echo64/{a,off}` (a = `RESONANCE_CHIME_ENABLED`, `ARCADE_AI_CHIME_ON`, `ARCADE_AI_CHIME_ESCAPE_ON` true, `CHIME_DAMAGE` 9, `CHIME_COOLDOWN_TICKS` 800; off = untouched). Each: `tsx tools/ci/cpu-slot.ts -- tsx tools/sim/balance.ts --ruleset arcade --team-size 2 --seeds-2v2 64 --out X.json`, 17664 matches each. Deltas are a vs off (the tool's own printout compares to the 8-seed baseline and is not used).

| Hero | off % | 9/800 % | delta pp |
|---|---|---|---|
| quarrak (Echo's partner) | 47.4 | 51.0 | +3.6 |
| echo | 46.2 | 49.5 | +3.3 |
| abyssor | 46.8 | 45.6 | -1.2 |
| nykra | 45.2 | 44.2 | -1.0 |
| ouroth | 50.7 | 49.7 | -1.0 |
| wispera | 54.6 | 53.7 | -0.9 |
| every other hero | | | within 0.8 |

Largest mover +3.6 pp (Quarrak); the 16-seed +5.5 was noise. Stalemates 1 -> 1, timeouts 0 -> 0.

Verdict: GO for 2v2 at 9/800 (no hero moves 5 pp). 1v1 at 16 seeds already passed (Echo +3.2, echo-chime-remeasure-9-800-8-700). The flag flip itself is a separate sim change (SIM_VERSION bump) and should re-measure after it. Raw reports scratch-only.
