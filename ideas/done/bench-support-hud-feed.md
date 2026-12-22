---
status: done
blocked-by: support-bench-heal
added: 2026-11-29
priority: medium
---

# Bench support HUD: feed `HudPortraits.benchMarkers` and draw the numbers

sim: no | size: small | blocked-by: support-bench-heal

Follow-up of [bench-support-hud-event-mapping](../done/bench-support-hud-event-mapping.md). Glyphs are drawn from `HudPortraits.benchMarkers[team][slot]`, but nothing sets it. Remaining: each frame, collect the sim's support events through `toBenchSupportEvents`, call `benchMarkers(events, team, slot, tick, reduceMotion)` and assign the result; adjust `RawBenchSupport` and `RAW_EFFECTS` to the real event; draw the `label` number beside each glyph (pooled Text, shape plus number is the design) and a screen-reader `ariaLabel` hook; a screenshot check of the chips.

Progress (2026-11-30): the pure collector `src/game/hud/bench-support-feed.ts` (`BenchSupportFeed`: `push(raw)`, `prune`, `markers(tick, reducedMotion)` returns the `[team][slot]` grid) is built and tested against the injected `RawBenchSupport` shape. Still blocked: the sim emits no bench support events, so nothing calls `push` and `HudPortraits` still owns its own event list (`setSupportEvents`/`refreshMarkers`); wiring the feed in and adjusting `RawBenchSupport` to the real event waits for the sim slices. Number labels and the screenshot check are already shipped/owed per the mapping idea.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- Done slice: wiring `BenchSupportFeed` into the HUD per frame and real bench support sim events (shipped 2026-12-09, see the Done section below).

## Builder note 2026-12-01

A builder found the sim emits no bench-support events (`grep -rn 'bench.\?support' src/core` is empty), so wiring `BenchSupportFeed` into `HudPortraits` needs the backline support sim slices first ([backline-support-abilities](../done/backline-support-abilities.md)). The idea is sim-blocked: `blocked-by` in the header line now names that slug so `pool:check --next` lists it as `blocked-by` instead of a small candidate (the earlier free-text value was not honoured).

## Done (2026-12-09, support-bench-hud-e2e-slice)

Sim events (SIM 142/143/148) are mapped and fed by BenchSupportStep; tests/e2e/bench-support-real-sim.spec.ts drives a real 2v2 Arcade sim (no injected hook): heal and cleanse/boost labels appear on team 0 bench slot 0 only, including a same-tick swap; mutation (feed call removed) fails it. PC run passed, screenshot checked (+1% boost on the bench chip). Long gate (visual, about 20 s).

## Outcome

Shipped: sim events (SIM 142/143/148) feed `BenchSupportFeed` through BenchSupportStep. Evidence: `tests/e2e/bench-support-real-sim.spec.ts` (real 2v2 sim, no injected hook; passed on the PC, screenshot checked). The earlier OPEN bullet was stale.
