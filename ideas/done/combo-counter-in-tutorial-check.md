---
status: done
added: 2026-11-29
sim: no
---

# Combo counter in the tutorial: check

Question: does the tutorial draw the combo counter? If it does, the HUD avoid-dodge shot could extend `tests/e2e/combo-anchor.spec.ts` instead of adding a new spec. If it does not, decide whether it should (the tutorial teaches combos) and file the follow-up.

Steps: open the tutorial in a real-game screenshot, trigger a hit chain, note whether the counter shows and where it anchors; then add the avoid-dodge assertion to the existing spec.

## Answer (2026-11-29)

Not observed, so the avoid-dodge assertion was NOT added to `combo-anchor.spec.ts`.

- Code: the tutorial runs the same Arcade launch (`tutorialLaunch` -> `arcadeLaunch` -> Arena `ArcadeHudModel` -> Hud `comboBoxes()`), and the prompt card already publishes its box as avoid slot 2 (`src/game/app/tutorial-avoid.ts`, unit-tested). The counter machinery is therefore present.
- Real game (headless, PC, `#tutorial` lesson 3, the combo-anchor recipe: charge, then the CYCLE of primary/secondary, foe pinned): the foe's HP fell 802 -> 551 over 300 ticks (hits land one at a time, one per about 20 ticks) but `arena.fx().comboBoxes` stayed empty. `COMBO_MIN_HITS` is 2, so the hits never chained and no counter was drawn. Screenshot showed the 269 damage number, the stun chip and the lesson card, no counter.
- Conclusion: the tutorial teaches no combo and, with the idle foe and the scripted recipe, never shows the counter. Follow-up: `ideas/brainstorm/tutorial-combo-lesson.md`.
