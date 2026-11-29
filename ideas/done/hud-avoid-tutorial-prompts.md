---
status: done
added: 2026-11-29
size: S
sim: no
---

# HUD avoid source: tutorial prompts

Publish the tutorial prompt rect to a `tte.hudAvoid` slot so the anchored combo counter and other HUD items stay clear of it, and add a screenshot or e2e check that the counter dodges it. Remaining part of [hud-avoid-sources](hud-avoid-sources.md) (the hazard chip is done).

Done (2026-11-29): the tutorial card source already shipped (src/game/app/tutorial-avoid.ts); added a unit test in hud-combo-place.test.ts that the anchored counter moves clear of a rect in slot 2. Dodge check is unit-level (no screenshot).
