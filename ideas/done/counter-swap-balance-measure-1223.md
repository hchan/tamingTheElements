---
status: done
priority: low
added: 2026-12-23
---

# Measure counter swap (COUNTER_SWAP_ENABLED + ARCADE_AI_COUNTER_SWAP_ON)

## Problem

Measure `COUNTER_SWAP_ENABLED` (src/core/data/arcade-counter-swap.ts) together with `ARCADE_AI_COUNTER_SWAP_ON` (src/core/agents/scripted-ai/arcade-ai-knobs.ts) before any go-live flip. Measure only.

## Proposed fix

None here. Both flags set to true locally, `balance:compare` run, flags reverted (`git checkout -- src`). No src, golden, baseline or SIM_VERSION change.

## Test

- 2v2 (deciding, swap needs a partner): `pnpm balance:compare --ruleset arcade --team-size 2`.
- 1v1 no-change check: `pnpm balance:compare --ruleset arcade --roster full`.

## Outcome

**NO-GO** (2v2 moves one hero past the 5 pp tolerance; the verdict is borderline and rests on small samples).

2v2 (default roster): FAIL on ishimi.

| hero | base | now | delta |
|---|---|---|---|
| ishimi | 53.8% | 48.4% | -5.4 pp (FAIL) |
| pax | 54.9% | 50.5% | -4.4 pp |
| nykra | 47.3% | 51.1% | +3.8 pp |
| quarrak | 50.5% | 54.3% | +3.8 pp |
| wispera | 59.8% | 56.0% | -3.8 pp |
| morblass | 51.6% | 48.9% | -2.7 pp |
| lavax | 50.0% | 52.7% | +2.7 pp |
| treenoc | 45.1% | 47.8% | +2.7 pp |
| hyalia | 54.9% | 52.7% | -2.2 pp |
| echo | 42.9% | 45.1% | +2.2 pp |
| sindarosa | 44.0% | 46.2% | +2.2 pp |
| zephra | 58.7% | 60.9% | +2.2 pp |

Stalemates 0 -> 0, timeouts 0 -> 0. Melee vs ranged 48.6% -> 49.0%.

1v1 full roster (24 heroes): no change as expected. Largest mover kindrel +1.3 pp; no other hero over 1 pp. Stalemates 1 -> 1, timeouts 0 -> 0. Melee vs ranged 43.1% -> 43.5%.

Notes: ishimi also lands near 48 percent in 2v2 with the unrelated slime-ranged knob (ishimi-slime-ranged-measure-1223), so the 2v2 ishimi baseline may be stale or the 2v2 sample noisy (about 1.1 pp per game); a re-measure of main alone with more `--seeds-2v2` would separate that. Many heroes move 2 to 4 pp, so the swap does reshuffle 2v2, but only ishimi crosses 5 pp.

Recommendation: do not flip. Re-measure 2v2 with more seeds on both main and the flags before any retune. docs/design/dark-flags.md Verdict cells NOT updated: shared file held by luminance-phase-event-dark-1223 (pool:check exit 11); the coordinator should set both Verdict cells to "NO-GO (2v2 ishimi -5.4 pp), see counter-swap-balance-measure-1223".
