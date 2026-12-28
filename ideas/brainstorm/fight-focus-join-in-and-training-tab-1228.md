---
status: idea
added: 2026-12-28
priority: low
size: small
sim: no
class: bug
---

# Player 1 keeps their keys when the join-in picker opens, and the first Tab in Training is Run

## Findings

Seen while reading for `keyboard-focus-in-fights-1228`; neither was changed there.

- `src/game/app/join-in-screen.ts`: opening the picker during a fight focuses the first hero tile, so Player 1's attack key
  (Space or Enter) picks Player 2's hero.
- `src/game/app/training.ts` keeps focus on its "Training" heading when the fight starts, so the first Tab moves focus instead
  of running. A new screen's heading taking focus is the documented rule, so this needs a decision before a change.
- Nit, unverified: if the replay viewer uses the fight pause dialog with a local pause, resume now leaves focus on the page
  rather than on the replay button that had it.
