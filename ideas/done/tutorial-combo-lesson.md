---
status: done
added: 2026-11-29
sim: no
---

# Tutorial combo lesson and a chained-hit e2e probe

Found by `combo-counter-in-tutorial-check`: in `#tutorial` the combo recipe from `tests/e2e/combo-anchor.spec.ts` lands single hits (no chain, `COMBO_MIN_HITS` 2 never reached), so no counter appears and the lesson card has no combo lesson.

Do: (1) find an input sequence that chains 2+ hits on the idle tutorial foe (the foe is not stunned between hits; check hit-stun/juggle rules) and use it in a tutorial e2e that asserts the counter stays clear of the lesson card rect (`cardAvoidRect`, avoid slot 2); (2) decide whether a combo lesson should be added to `tutorial-steps.ts` (the tutorial teaches Super and Guard but not chaining).

## Findings (2026-11-29)

Sim-blocked: no. The tutorial hero is Fiara (ranged), so the combo-anchor recipe (Charge arrival hit, primary/secondary cycle) never chains: Charge does nothing for a ranged hero. A Node search over the sim (fiara vs the idle foe, foe pinned 80 px away as `arena.place` does in the specs; scratch only) found chains of 2: hold Trap (cmd bit 6) for 20 ticks, then Secondary (bit 5). Gaps 60 to 100 px all chain; 3 hits was not found by that two-phase search. `tests/e2e/tutorial.spec.ts` now drives that recipe in `#tutorial` and asserts the counter (team 0) appears, the card's rect is among its avoid rects, and the counter slid (dx > 0) clear of it.

Part 2 (a combo lesson in `tutorial-steps.ts`) is not built: the chain needs the foe pinned in place (otherwise knockback ends it) and a trap-then-shot sequence a new player will not find, so a lesson would need a design pass first. Left as a design question, not a todo for the tests.

Product finding: the camera keeps the duo centred, so mid-arena the foe's head is at screen x about 680, right under the centred card (HUD x 405 to 874, y 94 to 224), and the card is wider than the counter's maxSlide (190). There the counter has no free spot: it is "stuck" (alpha 0.4) and overlaps the card, by the existing fallback design. The e2e therefore runs near the right wall (me 1420, foe 1500) where the camera clamps and one slide clears the card. Follow-up filed: `ideas/brainstorm/tutorial-combo-stuck-under-card.md`.
