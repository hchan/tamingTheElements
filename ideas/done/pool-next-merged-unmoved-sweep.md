---
status: done
added: 2026-11-30
sim: no
size: S
priority: low
---

# pool:check --next merged-but-unmoved sweep

`pool:check --next` lists about 34 ideas as "merged but idea not moved to done". For each, move to done if every slice shipped, else add an explicit `- OPEN slice:` bullet. Docs only, no sim code.
# Sweep the 27 remaining "merged but idea not moved" ideas
After followups-1130e fixed `hasOpenSlice` (any `- OPEN slice...` bullet, any heading), `pool:check --next` still prints 27 merged-but-unmoved ideas (bench-support-hud-feed, elemental-cleanse, sf-training-mode, tilemap-environments, wraith-shimmer-screenshot, ...). Check each against its merge subject: fully done goes through `pnpm idea:move <slug> done`; slices remaining get an `- OPEN slice:` bullet. Root cause stays: builders do not run idea:move or set `status: done`; consider having `merge:queue` flag a merged `(<slug>)` whose idea is still in brainstorm.
