---
status: idea
blocked-by: backline-support-abilities
added: 2026-11-29
priority: medium
---

# Bench support HUD: feed `HudPortraits.benchMarkers` and draw the numbers

sim: no | size: small | blocked-by: backline-support-abilities

Follow-up of [bench-support-hud-event-mapping](../done/bench-support-hud-event-mapping.md). Glyphs are drawn from `HudPortraits.benchMarkers[team][slot]`, but nothing sets it. Remaining: each frame, collect the sim's support events through `toBenchSupportEvents`, call `benchMarkers(events, team, slot, tick, reduceMotion)` and assign the result; adjust `RawBenchSupport` and `RAW_EFFECTS` to the real event; draw the `label` number beside each glyph (pooled Text, shape plus number is the design) and a screen-reader `ariaLabel` hook; a screenshot check of the chips.

Progress (2026-11-30): the pure collector `src/game/hud/bench-support-feed.ts` (`BenchSupportFeed`: `push(raw)`, `prune`, `markers(tick, reducedMotion)` returns the `[team][slot]` grid) is built and tested against the injected `RawBenchSupport` shape. Still blocked: the sim emits no bench support events, so nothing calls `push` and `HudPortraits` still owns its own event list (`setSupportEvents`/`refreshMarkers`); wiring the feed in and adjusting `RawBenchSupport` to the real event waits for the sim slices. Number labels and the screenshot check are already shipped/owed per the mapping idea.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- OPEN slice: wiring `BenchSupportFeed` into the HUD per frame and real bench support sim events (blocked by the backline support sim slices).

## Builder note 2026-12-01

A builder found the sim emits no bench-support events (`grep -rn 'bench.\?support' src/core` is empty), so wiring `BenchSupportFeed` into `HudPortraits` needs the backline support sim slices first ([backline-support-abilities](../done/backline-support-abilities.md)). The idea is sim-blocked: `blocked-by` in the header line now names that slug so `pool:check --next` lists it as `blocked-by` instead of a small candidate (the earlier free-text value was not honoured).
