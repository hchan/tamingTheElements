---
status: done
added: 2026-12-27
priority: medium
class: bug
---
# Fight texts no longer cover each other

Left over from the Sudden Death display fix:

- Element gems are drawn over the words of the floor chip ("WATER +HP").
- The "Press to join in" prompt can cover the combo tally in a normal fight.
- "FINAL SECONDS" overlaps the left life bar.

Goal: none of the three overlap, at normal and high contrast and with reduced motion, checked by a position test and before and after pictures.

## Outcome

All three were real and are fixed. A floor chip under a gem moves to its other slot (words hide if both slots are covered), the combo tally treats the join-in prompt as taken space, and "FINAL SECONDS" sits under the win pips with the WINS captions hidden while it shows.

Tests: `src/game/fx/terrain-view-chips.test.ts`, `src/game/fx/gem-view.test.ts`, `src/game/hud/hud-combo-place.test.ts`, `src/game/hud/round-parts.test.ts`, `src/game/hud/round-view.test.ts`.

Pictures (before, after, after at high contrast with reduced motion) exist for the gem chip and FINAL SECONDS. The join-in prompt case has no picture (the combo tally did not form in the temporary picture spec), so it rests on the position test alone.
