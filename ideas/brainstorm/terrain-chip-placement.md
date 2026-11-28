---
status: idea
added: 2026-11-28
---

# Terrain chip placement and plate redesign

Split from qa-r38-desktop-notes (closed 2026-11-28). The chip contrast fix (plate 0.96, dark halo on water and air) and the TAG call collision are done; what remains is the layout.

- Terrain chips (FIRE x2, WATER +HP, AIR x2) are still plain pill labels at scattered spots, not tied to a stage feature or a floor patch edge.
- Option to test: anchor each chip to its patch's rim with a fixed slot rule, and give it a small element icon so it reads as a pickup cue without relying on colour alone.
- Code today: `src/game/fx/terrain-view-chips.ts` (`placeChipsIn`), `src/game/fx/terrain-view-draw.ts` (`paintChip`, `drawChipPlate`).
- Acceptance: a unit test for the slot rule, and real-game screenshots on all four stages at 1280x720 (water and air included) before calling it done.
