---
status: idea
priority: medium
sim: no
added: 2026-12-14
---

# Cross-up facing: charge flag in the view and a stunned-hero screenshot spec

Follow-ups of facing-view-draw-toward-foe (view-only fix merged in pose-layer.ts via foe-facing.ts).

- The render view exposes stunned, guarding and rooted but not dash or charge activity. The fix treats a live dash pose (PoseKind.dash, from the dashed event, 200 ms) as locked; a charge is NOT covered. Expose the sim's own `!canAct` (or dash/charge flags) on RenderArcade, or track chargeStarted/chargeEnded in PoseLayer, and add it to `locked` in `PoseLayer.drawnAim`.
- No real-game screenshot of a stunned hero after a cross-up exists: add a small spec next to tests/e2e/hero-facing-*.spec.ts that stuns a hero, moves the foe across, and shoots (PC router only).
