---
status: done
added: 2026-11-29
sim: no | size: S
blocked-by: none
---

# Re-add a light-hit case to the fixed-tick shots spec

Goal: the light-hit case was dropped when headless-hit-burst-shots.spec.ts was deduped into tests/e2e/headless-fixed-tick-shots.spec.ts (its 140 px gap was too far for the blow to land). Re-add it with a closer gap so the light-hit streak, hit-stop and shake frames are covered next to the super case. See [qa-hit-feel-r34-r40](../in-progress/qa-hit-feel-r34-r40.md).

Result (2026-11-29): added `fixed-tick light hit` to tests/e2e/headless-fixed-tick-shots.spec.ts (Cyclonius Wind Cone on the secondary button, gap 60 px, foe at x 640). The real cause of the old miss was not only the gap: the demo match uses a fixed seed (the URL `seed=` is ignored) whose stage has a rock at about x 840 to 900, y 360 to 420 that stops light shots; the super is not blocked. The case asserts a live streak fan (hitFx), hit-stop frozen (sweepDrawn), no shake for a light blow (measured: shaking() false), and the fan gone on aged frames. Passed on the PC, 12 of 12.
Progress (2026-11-29, stale sweep): shipped; see the merge commit for (fixed-tick-shots-light-hit-case) on main.
