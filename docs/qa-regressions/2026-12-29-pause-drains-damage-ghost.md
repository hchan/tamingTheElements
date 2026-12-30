---
date: 2026-12-29
report: "Pausing just after a hit drained the lost-life ghost behind the pause screen"
cause: "The HUD scene keeps updating while the sim is paused, and the ghost bar stepped by frame time (idea [pause-holds-damage-ghost-1229](../../ideas/done/pause-holds-damage-ghost-1229.md))"
test: "`src/game/hud/hud-bar-painter.trail.test.ts`"
screenshot: "none"
---

Found by test (not owner-reported).
