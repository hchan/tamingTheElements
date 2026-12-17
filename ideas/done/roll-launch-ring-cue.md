---
status: done
priority: low
added: 2026-12-10
---

# Roll launch ring cue (roll-launch-ring-cue)

A `dashed` event during a roll draws one ring in `ROLL_COLOR` (teal, distinct from `SUPER_JUMP_COLOR` and `DODGE_COLOR`), static under reduced motion. New `roll` option on `DefenceFx` (src/game/fx/defence-fx.ts), wired in src/game/fx/defence-view.ts as `ROLL_ENABLED && view.arcade()?.roll(id) === true`, so nothing shows while the roll is off. A super jump keeps its violet ring. No sim change. Parent: [mvc-dash-roll-cancel](../in-progress/mvc-dash-roll-cancel.md).
