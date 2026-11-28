---
status: done
added: 2026-11-14
shipped: closed out 2026-11-27 on wt-idea-b25; element-shaped hit marks, contrast fix and sand-stage checks already on main; leftovers split into ideas/brainstorm/qa-r40-*.md (4 files).
---

# QA r40 hit feel and stages

Closed out 2026-11-27 (builder b25). Screenshots were in ~/claudetmp/qa-r40/ (scratch, not in the repo).

Triage against main:

- Hit pop (flat white fan, element texture): partly done. Element tint and shape are on main (`sparkStyleFor` in `src/game/fx/hit-feel.ts`, `tests/e2e/hit-mark-element.spec.ts`). The ember and shard texture layer is a leftover: `ideas/brainstorm/qa-r40-element-burst-texture-layer.md`.
- Lunge and hit-stop assertion: partly done. `tests/e2e/hit-feel-capture.spec.ts` checks defender recoil and that the attacker is not dragged, and `lungeOffset` is unit tested. The attacker's own forward lunge over frames is a leftover: `ideas/brainstorm/qa-r40-lunge-displacement-assert.md`.
- Terrain chip contrast on the gale stage: already fixed (the note itself says so). Glyph legibility inside the tile patches on rain is a leftover: `ideas/brainstorm/qa-r40-terrain-patch-glyph-legibility.md`.
- Earth (sand) stage spawn clearance and banner pills: checked, no action needed.
- 2v2 "FIRE x2" chip over the foe silhouette, and the FIGHT! text under the super effect at tick ~91: still open. Leftover: `ideas/brainstorm/qa-r40-hud-chip-and-banner-draw-order.md`.
- Phone, portrait and touch items: none in this file; nothing to close.
