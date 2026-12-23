---
status: done
priority: medium
class: balance
size: S
parent: archon-freeze-heal-remove
added: 2026-12-23
---

# Freeze rider tuning: CC_FREEZE_TICKS sweep

## Problem

The slice B re-measure of the Kelp Lash freeze rider (`FREEZE_RIDER_ENABLED` on, `CC_FREEZE_TICKS` 30) was NO-GO: Nykra +6.9 pp 1v1, over the 5 pp bar. Find a shorter freeze that passes.

## Proposed fix

Measure `CC_FREEZE_TICKS` 22 (about 75 percent) and 15 (50 percent) against a flags-off reference (`withCrowdControl` only), 16 seeds 1v1 and 2v2, in scratch copies. No shipped default changes.

## Test

Per-variant win-rate tables from the balance JSON; bar: no hero moves more than 5 pp, stalemates and timeouts not up.

## Outcome (measurement, 2026-12-23)

Method: scratch copies of src, tools, tests/fixtures under `.scratch/ftm/{ref,t22,t15}`; `TTE_SIM_FLAGS=withCrowdControl`; Arcade, aiLevel 3, seed 1; 1v1 `--roster full` 16 seeds (4416 matches), 2v2 16 seeds; one `cpu-slot` run at a time. t22 and t15 set `FREEZE_RIDER_ENABLED = true` and `CC_FREEZE_TICKS` 22 / 15 (shipped value 30); ref is flags off (cc only). Shipped src, SIM_VERSION, goldens and baselines untouched. Deltas are percentage points vs ref.

| variant | 1v1 Nykra | 1v1 largest other | 1v1 stalemates / timeouts | 2v2 Nykra | 2v2 largest other | 2v2 stalemates / timeouts |
| --- | --- | --- | --- | --- | --- | --- |
| ref (cc only) | 0 | 0 | 1 / 0 | 0 | 0 | 0 / 0 |
| t22 (22 ticks) | +6.5 (FAIL) | pax -1.6 | 1 / 0 | +1.6 | cyclonius +4.9 (thin) | 0 / 0 |
| t15 (15 ticks) | -1.1 | morblass +1.6 | 1 / 0 | -1.9 | kindrel -2.2 | 0 / 0 |

Verdict: 22 ticks is NO-GO (Nykra +6.5 pp 1v1, over the 5 pp bar, no better than 30). 15 ticks passes 1v1 (max move 1.6 pp, stalemates and timeouts unchanged) but Nykra is -1.1 pp, i.e. the rider has no measurable effect at that length; so it is safe to ship but also pointless as a Nykra buff. Recommendation: if the rider must go live, ship `CC_FREEZE_TICKS` 15; t15 2v2 confirmed it (max move 2.2 pp, Nykra -1.9 pp, stalemates and timeouts 0 / 0). Coordinator decision 2026-12-23: keep `FREEZE_RIDER_ENABLED` off, since 15 ticks gives Nykra nothing (raw JSON in the builder worktree `.scratch/ftm/t15-2v2.json` while it exists); otherwise leave `FREEZE_RIDER_ENABLED` off. Between 15 and 22 (for example 18) is untested. Go-live still needs SIM_VERSION bump, goldens and baselines.
