---
status: done
added: 2026-12-29
priority: medium
sim: no
class: qa
---
# How even are the heroes on Hard, and on the full roster, under the SIM 192 rules?

## Goal

`tests/fixtures/balance/arcade-hard-baseline.json` and `arcade-full-baseline.json` were last recorded on SIM 181. The computer
opponent and many rules changed since (`src/core/version.ts`, 182 to 192). Re-record both with their own parameters and compare.
Measurement only: no `src/core` or balance number changes.

## Files

- `tests/fixtures/balance/arcade-hard-baseline.json`, `tests/fixtures/balance/arcade-full-baseline.json`
- `docs/BALANCE.md`

## Test

`tests/repo/balance-gate.test.ts`, `balance-hard-params.test.ts`, `balance-full-roster.test.ts`.

## Acceptance

Both files recorded on SIM 192; per-hero old and new win rates, largest moves, stalemates, timeouts and every hero outside 40 to 60 %
written down.

## Outcome (2026-12-29)

Both files are re-recorded on SIM 192 with their own parameters (64 seeds, seed 1, 17,664 matches, 1,472 games per hero). No
`src/core` or balance number changed. All figures are measured, computer against computer, win rate in percent.

The full roster at Normal is inside the band: 41.2 to 59.2 %, every hero inside 40 to 60 %. Hard is not even: 19.5 to 73.8 %, 17 of
24 heroes outside 40 to 60 % (8 on SIM 181), standard deviation 10.4 -> 16.6 points, melee against ranged 51.5 -> 75.1 %. The cause
was not measured; the coordinator decides what follows. Stalemates 0 -> 0 (Hard) and 8 -> 8 (full); no timeouts.

| hero | Hard 181 | Hard 192 | move | Full 181 | Full 192 | move |
|---|---|---|---|---|---|---|
| curomo | 64.1 | 73.8 | +9.7 | 51.1 | 50.0 | -1.1 |
| abyssor | 54.2 | 73.7 | +19.5 | 43.6 | 42.2 | -1.4 |
| durrok | 31.6 | 71.7 | +40.1 | 45.0 | 45.9 | +0.9 |
| vortigal | 37.7 | 69.7 | +32.0 | 43.5 | 42.8 | -0.7 |
| treenoc | 47.9 | 68.8 | +20.9 | 40.2 | 45.4 | +5.2 |
| nykra | 27.9 | 68.5 | +40.6 | 51.1 | 49.1 | -2.0 |
| wispera | 55.7 | 67.2 | +11.5 | 44.0 | 41.7 | -2.3 |
| ouroth | 55.1 | 65.2 | +10.1 | 57.9 | 52.4 | -5.5 |
| brazgor | 54.1 | 58.8 | +4.7 | 47.6 | 51.4 | +3.8 |
| morblass | 55.8 | 55.1 | -0.7 | 55.9 | 59.2 | +3.3 |
| echo | 76.4 | 54.8 | -21.6 | 49.0 | 48.1 | -0.9 |
| lavax | 49.4 | 49.0 | -0.4 | 56.0 | 58.6 | +2.6 |
| sindarosa | 50.0 | 46.9 | -3.1 | 59.5 | 58.1 | -1.4 |
| kindrel | 42.3 | 45.4 | +3.1 | 46.4 | 48.5 | +2.1 |
| fiara | 58.4 | 44.5 | -13.9 | 55.3 | 53.7 | -1.6 |
| pax | 62.3 | 39.5 | -22.8 | 44.7 | 42.1 | -2.6 |
| zephra | 47.6 | 35.1 | -12.5 | 52.4 | 54.2 | +1.8 |
| rokcore | 38.2 | 34.9 | -3.3 | 48.6 | 51.1 | +2.5 |
| cyclonius | 51.7 | 34.3 | -17.4 | 53.7 | 54.6 | +0.9 |
| ishimi | 50.4 | 33.5 | -16.9 | 52.2 | 50.8 | -1.4 |
| hyalia | 48.2 | 31.9 | -16.3 | 56.0 | 57.0 | +1.0 |
| glimmaw | 49.3 | 31.7 | -17.6 | 46.4 | 48.0 | +1.6 |
| umbrel | 54.3 | 26.5 | -27.8 | 55.2 | 53.9 | -1.3 |
| quarrak | 37.3 | 19.5 | -17.8 | 44.6 | 41.2 | -3.4 |

Commands, one after the other, each through `tools/ci/cpu-slot.ts`, on the Mac:
`tsx tools/sim/balance.ts --record --ruleset arcade --roster full --ai-level hard` (47 min), then the same without
`--ai-level hard` (63 min).
