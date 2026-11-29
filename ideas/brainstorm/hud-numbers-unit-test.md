---
status: idea
added: 2026-11-28
sim: no | size: S | blocked-by: none
---

# Unit test for hud-numbers pops

From qa-r39-hit-feel: src/game/hud/hud-numbers.ts has no unit test. Add src/game/hud/hud-numbers.test.ts: one pop per hit event, no stale second pop, multi-hit pops do not overlap. Fix only if red. Accept: tests pass.
