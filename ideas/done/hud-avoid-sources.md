---
status: done
added: 2026-11-19
---

# More HUD avoid sources

Publish more rects (terrain hazards, tutorial prompts) to the tte.hudAvoid registry so the anchored counter stays clear of them. Follow-up to [combo-counter-anchoring](combo-counter-anchoring.md).

## Progress (2026-11-20)

Done: the hazard warning chip (LAVA/TIDE/ROCKFALL/GUST + seconds) now publishes its box in HUD px to slot 1 of `tte.hudAvoid` (`chipAvoidRect`, `publishAvoidSlot` in `src/game/fx/hazard-view.ts`), cleared when the chip hides or the view tears down. Unit-tested (`hazard-view.test.ts`). Not done: tutorial prompts as a source; no screenshot check that the combo counter actually dodges the chip. Status stays in-progress.

Status: hazard chip publishes to tte.hudAvoid; remaining: tutorial prompts source and a dodge screenshot. (triaged 2026-11-27)

Progress (2026-11-28, ideas hygiene): f9354e45c shipped the hazard chip source. Remains: tutorial prompts source and a dodge screenshot.
Progress: tutorial prompt card now publishes to slot 2 of tte.hudAvoid (src/game/app/tutorial-avoid.ts, wired in tutorial.ts), cleared on hide, restart and teardown; unit-tested. No screenshot check.

Done (2026-11-29, verified): hazard chip (slot 1, hazard-view.ts) and tutorial card (slot 2, tutorial-avoid.ts) both publish to tte.hudAvoid; the combo counter dodge is unit-tested (hud-combo-place.test.ts, hud-avoid-tutorial-prompts). No screenshot check; unit coverage accepted.
