---
status: idea
added: 2026-11-29
---

# Bench support HUD: feed `HudPortraits.benchMarkers` and draw the numbers

sim: no | size: small | blocked-by: the backline support sim slices (no bench support events exist in `src/core/sim/events.ts`)

Follow-up of [bench-support-hud-event-mapping](../done/bench-support-hud-event-mapping.md). Glyphs are drawn from `HudPortraits.benchMarkers[team][slot]`, but nothing sets it. Remaining: each frame, collect the sim's support events through `toBenchSupportEvents`, call `benchMarkers(events, team, slot, tick, reduceMotion)` and assign the result; adjust `RawBenchSupport` and `RAW_EFFECTS` to the real event; draw the `label` number beside each glyph (pooled Text, shape plus number is the design) and a screen-reader `ariaLabel` hook; a screenshot check of the chips.
