---
status: done
added: 2026-11-28
sim: no | size: small | blocked-by: none
---

# pose-layer.ts is over its 500-line cap

`tests/repo/file-size.test.ts` is red on main: `src/game/views/pose-layer.ts` is 502-503 lines (cc-pose-wiring grew it). Move one cohesive block into a sibling module (pure move, no behaviour change, draw order identical) until it is under 500, then ratchet its cap in `tools/ci/size-grandfather.json` if it lists one.

Acceptance: `file-size.test.ts` green; specs sprite-sheets, status-fx, cc-fx still pass.

Shipped 2026-11-28: pose constants split into `src/game/views/pose-layer-consts.ts` (merge 9d20be55b, fbaf38941); `src/game/views/pose-layer.ts` is now 489 lines, under the 500 cap.
