---
status: idea
added: 2026-11-27
---

# QA r40 leftover: element-shaped texture on the hit burst

Split from `ideas/done/qa-r40-hit-feel-and-stages.md`. Hit marks already take their tint and shape from the element (`sparkStyleFor` in `src/game/fx/hit-feel.ts`, checked by `tests/e2e/hit-mark-element.spec.ts`). The remaining gap is texture: the burst is still a flat white fan.

- Add a short ember layer for a fire defender and a rock-shard layer for an earth defender, drawn over the white fan for about 200 ms.
- Keep it under reduced motion (no extra layer) and cap the particle count so the burst stays cheap.
- Visual work: approve with a real-game capture (hit-mark-element style screenshots) and the art-director review.
