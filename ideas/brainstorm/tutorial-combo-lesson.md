---
status: idea
added: 2026-11-29
sim: no
---

# Tutorial combo lesson and a chained-hit e2e probe

Found by `combo-counter-in-tutorial-check`: in `#tutorial` the combo recipe from `tests/e2e/combo-anchor.spec.ts` lands single hits (no chain, `COMBO_MIN_HITS` 2 never reached), so no counter appears and the lesson card has no combo lesson.

Do: (1) find an input sequence that chains 2+ hits on the idle tutorial foe (the foe is not stunned between hits; check hit-stun/juggle rules) and use it in a tutorial e2e that asserts the counter stays clear of the lesson card rect (`cardAvoidRect`, avoid slot 2); (2) decide whether a combo lesson should be added to `tutorial-steps.ts` (the tutorial teaches Super and Guard but not chaining).
