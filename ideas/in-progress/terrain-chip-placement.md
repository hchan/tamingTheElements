---
status: in-progress
added: 2026-11-28
---

# Terrain chip placement and plate redesign

Split from qa-r38-desktop-notes (closed 2026-11-28). The chip contrast fix (plate 0.96, dark halo on water and air) and the TAG call collision are done; what remains is the layout.

- Terrain chips (FIRE x2, WATER +HP, AIR x2) are still plain pill labels at scattered spots, not tied to a stage feature or a floor patch edge.
- Option to test: anchor each chip to its patch's rim with a fixed slot rule, and give it a small element icon so it reads as a pickup cue without relying on colour alone.
- Code today: `src/game/fx/terrain-view-chips.ts` (`placeChipsIn`), `src/game/fx/terrain-view-draw.ts` (`paintChip`, `drawChipPlate`).
- Acceptance: a unit test for the slot rule, and real-game screenshots on all four stages at 1280x720 (water and air included) before calling it done.

## Findings (2026-11-28, scoping pass, no src change)

- The premise is partly stale. Placement already follows a fixed rule: `chipOwner` (terrain-fx.ts) picks ONE patch per layout (nearest the arena middle), so there is one chip, not several scattered ones. In `terrain-view.ts` `drawLabels` its x is the patch centre and its y is `CHIP_GAP` outside the patch's near horizontal edge (above in the top half, below in the bottom half), clamped to the field. `placeChipsIn` then uses an alternate slot (the opposite edge) when a fighter covers the base slot (returns after `SLOT_HOLD` clear frames), and `chipCentreX` keeps the plate inside the view (`CHIP_MARGIN`). Unit tests exist for `chipCentreX` and `chipOwner` in `src/game/fx/terrain-fx.test.ts`; `tests/e2e/terrain-chips-water.spec.ts` covers water.
- Plates are already element slabs (`terrain-plate.ts`: chamfered stone, stage-colour rim, per-element detail: ember cracks, ripples, pebbles, grooves). The detail is decoration, not a glyph. The flame/drop/block/swirl `icon()` in `terrain-chip-icons.ts` exists but only the buff badge uses it.
- So the real remaining gap is the second bullet only: no element icon on the chip. Placement already sits at the rim (patch-centre x, `CHIP_GAP` off the near edge); a "fixed slot rule" would only extract the inline y maths from `drawLabels` into a pure, testable function.
- Scope: render-only (`src/game/fx`), no sim or golden impact, no `src/core`. Files: terrain-view.ts (487 lines, near the 500 cap), terrain-chip-icons.ts, terrain-plate.ts, terrain-view-draw.ts. Widening the plate for an icon changes `t.width`-based `chipBox`, so the label offset and the body-avoidance box must grow with it.
- Risk: a wider chip is more likely to be covered by a fighter and flip slots; check on the water spec. Screenshots at 1280x720 on all four stages are still owed.

Follow-ups (S, render-only, sequential since both touch terrain-view.ts):
1. Draw `icon()` at the left of the chip plate (plate width = text + ICON + gap; text offset and `chipBox` follow) and extract the base-y rule into a tested pure function in terrain-fx.ts.
2. Real-game screenshots of the chip on fire, water, earth and air at 1280x720 (after 1), attached to this file; extend `terrain-chips-water.spec.ts` only if the wider plate flips slots.
