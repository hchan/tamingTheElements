---
status: done
priority: medium
added: 2026-12-19
---

# Magic orbs: derive the orb y from the live chip block

Goal: `orbRect` in `src/game/hud/magic-orbs-view.ts` assumed at most two chip rows, so a wrapped health label pushed the chips onto the orbs. Derive the orb y from the bottom edge of the published chip rects (CHIP_RECTS_KEY), with a failing 3-row test first.

Source: [archon-magic-review-minors-1219](../brainstorm/archon-magic-review-minors-1219.md) (M6b minor).

## Outcome

Added `orbY(chips)`; `orbRect(team, chips?)` and `MagicOrbsView.draw` use it, reading the live chip rects from the registry (CHIP_RECTS_KEY). The orbs rest at ORB_Y and drop below the chip block when it is taller. Test: "wrapped label (3 chip rows): the orbs sit below the live chip block" in `src/game/hud/magic-orbs-view.test.ts`. The M6b minor is removed from the source idea.
