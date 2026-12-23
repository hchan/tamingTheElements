---
status: done
priority: low
added: 2026-12-23
---

# Measure ARCADE_AI_SLIME_RANGED_ON balance (dark AI knob, measure only)

## Problem

Measure `ARCADE_AI_SLIME_RANGED_ON` (src/core/agents/scripted-ai/arcade-ai-knobs.ts) before any go-live flip. Measure only.

## Proposed fix

None here. Knob flipped to true locally, `balance:compare` run, knob reverted (`git checkout -- src`). No src, golden, baseline or SIM_VERSION change.

## Test

- 1v1: `pnpm balance:compare --ruleset arcade --roster full` (arcade-full baseline).
- 2v2: `pnpm balance:compare --ruleset arcade --team-size 2` (`--roster full` is 1v1 only; 2v2 uses its default roster and arcade-2v2 baseline).

## Outcome

**NO-GO** (2v2 moves two heroes 5 pp or more).

1v1 full roster (24 heroes): largest movers ishimi -1.7 pp (53.3 -> 51.6), curomo +1.6, vortigal +0.9, durrok +0.8, kindrel +0.8. None at 5 pp. Stalemates 1 -> 1, timeouts 0 -> 0. Melee vs ranged 43.1% -> 43.6%.

2v2 (default roster): FAIL on two heroes.

| hero | base | now | delta |
|---|---|---|---|
| ishimi | 53.8% | 47.8% | -6.0 pp (FAIL) |
| brazgor | 55.4% | 49.5% | -5.9 pp (FAIL) |
| fiara | 51.6% | 55.4% | +3.8 pp |
| kindrel | 50.5% | 53.3% | +2.8 pp |
| lavax | 50.0% | 47.8% | -2.2 pp |

Stalemates 0 -> 0, timeouts 0 -> 0. Melee vs ranged 48.6% -> 49.0%.

Trap count: the report does not give it (not measured).

Recommendation: do not flip. Ishimi loses 1.7 pp in 1v1 and 6.0 pp in 2v2, so the knob as tuned (300 px band) makes her weaker, not stronger; the brazgor drop is probably spillover from changed 2v2 pairings. 2v2 samples are small (about 1.1 pp per game), so a re-measure with `--seeds-2v2` more seeds could separate noise from effect before a retune of `ARCADE_AI_SLIME_RANGED_PX`. No go-live idea filed.
