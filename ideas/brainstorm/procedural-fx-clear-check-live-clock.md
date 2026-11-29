---
status: idea
added: 2026-11-29
---

# Re-check stuck procedural fx under a live (non-manual) clock

sim: no | size: small | blocked-by: procedural-fx-screenshots-owed

Talon rake, hoof crash and hurl rock fx (and the generic damage number) still render 3 s of sim time plus 2 s of real time after the hit when driven by `arena.step` with `manual=1`. Lure orb clears. Find out whether the fx timers follow wall-clock, render ticks or sim ticks; if a harness artifact, make the shots spec step through the real scene loop (or read fx object counts via a debug hook) and assert the fx count returns to 0; if real, fix the cleanup. Evidence: spec `tests/e2e/procedural-fx-shots.spec.ts` `*-after.png`. Do not edit procedural-fx-hurl-rock-hoof-crash-visibility (another builder).
