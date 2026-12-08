---
status: done
added: 2026-11-29
sim: no
size: S
blocked-by: none
---

# Hit debris visibility tune

The merged defender debris layer (src/game/fx/hit-debris.ts, hit-debris-view.ts) is too faint in the real game: pieces are about 3 px and get lost under the contact mark, the damage number and the Snag effect in busy frames. Tune size, reach and alpha in hit-debris.ts only (view only: no src/core, no RNG, no trig; same hit sheds the same pieces; reduced motion still draws none), update the unit pins on purpose, and check before/after with real-game headless screenshots from tests/e2e/hit-debris-shot.spec.ts.

## Result (2026-11-29)

Piece size 3.4 to 6.8 (air 2.2 to 4), reach about 1.5x (earth 36 to 104, so chips clear the body), alpha holds 1 until 70 % of life, gravity scaled to match; the held (manual-step) frame starts pieces 300 ms in instead of 90 so a paused shot shows them out of the body. Before/after real-game shots were checked: embers and rock chips now read next to the contact mark, damage number and Snag.
