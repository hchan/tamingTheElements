---
status: idea
added: 2026-12-14
priority: high
sim: no
Owner-gated: no
---

# Mirror the super cut-in toward the foe by caster side

The owner saw heroes facing the wrong way. A facing audit found every sheet row consistent with NATIVE_FACING, but the super cut-in composite was drawn unmirrored, so nykra (art runs east, sheet looks west) always ran right, whichever side the caster stood on.

Rule: the cut-in hero faces the foe. `side` (-1 caster left, 1 caster right, from `casterX < 640` in `super-cut.ts`) picks a flip using the composite's own native facing, measured per image (`CUTIN_NATIVE_FACING` in `src/game/fx/cutin-gate.ts`, pure `cutinFlipX`, applied with `setFlipX` in `cutin-view.ts`). Measured: curomo, sindarosa and vortigal run west; ten heroes run east; eight are front-facing and never flip.

Render only, no sim. Follow-up if wanted: a repo test that fails when a new cut-in PNG has no `CUTIN_NATIVE_FACING` entry (the unit test already covers the two hero sets).
