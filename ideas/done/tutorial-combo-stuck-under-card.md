---
status: done
added: 2026-11-29
sim: no
---

# Tutorial: combo counter is stuck (faint) under the lesson card mid-arena

Found by `tutorial-combo-lesson`: in `#tutorial` the camera centres the duo, so the foe's head is at screen x about 680, under the centred lesson card (468 px wide). The anchored counter cannot lift (card above, HUD ceiling 203, number lane below) and cannot slide clear (`maxSlide` 190 is less than half the card plus the counter), so it ends up stuck: alpha 0.4, overlapping the card. Measured at 1280x720 with me 700 / foe 780 (and 860/940): `stuck: true`, `dx 0`, `dy 0`, counter {619,203,122,70} vs card {405,94,468,130}.

Options: shrink or move the card while a combo is live (hide it for `COMBO_HOLD_MS`), dock the card top-left in the tutorial, or let the counter use the band slot (`mode: 'band'`) while the card is up. Pick one, then extend the e2e in `tests/e2e/tutorial.spec.ts` (it currently runs near the right wall where the slide works).

Done: 8ef1a9365
