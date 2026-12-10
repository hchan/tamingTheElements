---
status: done
priority: low
added: 2026-12-08
---

# Hard AI usage, L5 vs L3 (hard-ai-usage-l5-vs-l3)

Measurement only, no src change. The coordinator will link this from hard-ai-spread.

Commands (both rc 0, measurement): `corepack pnpm exec tsx tools/sim/ability-usage.ts --ruleset arcade --roster full --ai-level {5,3} --seeds 8 --seed 1001 --out out/usage-l{5,3}.json`. Per hero: casts/min is the sum of `castsPerMinute` over the hero's ability rows; uptime is the mean of `uptime` over those rows (both copied from the JSON `rows`).

## Usage at L5 vs L3

| hero | group | casts/min L5 | casts/min L3 | uptime L5 | uptime L3 |
|---|---|---|---|---|---|
| quarrak | under | 25.3 | 31.4 | 34.8% | 24.9% |
| hyalia | under | 24.9 | 35.3 | 12.6% | 9.4% |
| zephra | under | 57.5 | 71.9 | 25.5% | 23.0% |
| rokcore | under | 79.3 | 84.4 | 49.2% | 45.1% |
| cyclonius | under | 78.4 | 86.4 | 41.1% | 33.4% |
| sindarosa | under | 43.9 | 52.5 | 31.1% | 30.1% |
| umbrel | under | 21.8 | 29.2 | 21.6% | 15.7% |
| lavax | under | 60.9 | 75.5 | 44.4% | 41.7% |
| mean under (8) | | 49.0 | 58.3 | 32.5% | 27.9% |
| echo | over | 12.1 | 12.0 | 24.7% | 24.7% |
| pax | over | 15.1 | 15.8 | 15.1% | 15.0% |
| curomo | over | 13.8 | 24.5 | 4.9% | 8.7% |
| brazgor | over | 10.5 | 16.5 | 4.7% | 8.7% |
| wispera | over | 15.4 | 26.9 | 5.2% | 8.9% |
| treenoc | over | 14.3 | 24.6 | 5.1% | 8.7% |
| ouroth | over | 12.6 | 21.7 | 5.3% | 8.9% |
| mean over (7) | | 13.4 | 20.3 | 9.3% | 11.9% |

Most likely lever: cast rate is not the gap (under-played heroes cast about 3.7x more per minute than over-played at L5 and still lose), so the lever is value per cast (which abilities the L5 AI picks, and hit rate or targeting), not making under-played heroes cast more. Hypothesis from usage numbers only; hit/cast was not compared here.
