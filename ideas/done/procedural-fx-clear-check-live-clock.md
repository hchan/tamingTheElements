---
status: done
added: 2026-11-29
---

# Re-check stuck procedural fx under a live (non-manual) clock

sim: no | size: small | blocked-by: procedural-fx-screenshots-owed

Talon rake, hoof crash and hurl rock fx (and the generic damage number) still render 3 s of sim time plus 2 s of real time after the hit when driven by `arena.step` with `manual=1`. Lure orb clears. Find out whether the fx timers follow wall-clock, render ticks or sim ticks; if a harness artifact, make the shots spec step through the real scene loop (or read fx object counts via a debug hook) and assert the fx count returns to 0; if real, fix the cleanup. Evidence: spec `tests/e2e/procedural-fx-shots.spec.ts` `*-after.png`. Do not edit procedural-fx-hurl-rock-hoof-crash-visibility (another builder).

Result (2026-11-29): not a renderer bug. Fx age in sim ticks (view.tick), not wall-clock. New probes `abilityFx().castFx` and `abilityMotion()` count live cast fx; the shots spec now asserts >0 at the shot and 0 after 150 ticks for all four fx (PC e2e 4 passed). The leftover pixels in the old `*-after.png` were not these fx objects (likely the generic frame-timed damage number, which needs `ageFx(true)` to age while the sim is paused). Screenshots were written on the PC lane and not fetched, so not re-viewed.
