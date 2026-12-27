---
status: idea
added: 2026-12-27
sim: no
size: S
blocked-by: none
priority: medium
class: bug
---

# hud-corner-overlaps-1227

Goal: fix two overlaps seen in real-game pictures.

1. The fullscreen button (top right of the stage) covers the top of the right fighter's portrait in the older health-words HUD
   (Replay Viewer, 1280x720).
2. The "Press to join in" box straddles the left edge of the results panel at the end of a fight.

Acceptance: each overlap has a test that fails on the old code, and before and after real-game pictures.
