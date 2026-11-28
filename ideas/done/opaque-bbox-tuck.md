---
status: done
added: 2026-11-15
---

Status: view side done (opaque-span.ts, opaque-scan.ts, boxSpanX in hero-scale.ts, unit test). Remains: a real-game screenshot at both walls; 80 px legacy strips stay unmeasured.

# Tuck on the opaque bounding box

wallTuck uses the frame box, not the opaque pixels, so transparent padding leaves a gap or clips art at the wall. Use an opaque bbox per frame.

## Progress

2026-11-26: view side done. `src/game/views/opaque-span.ts` (measure + customData key), `opaque-scan.ts` (canvas scan of boxed portrait-rig frames when the atlas registers, in `pose-sheets.ts`), and `boxSpanX` in `hero-scale.ts` now spans the measured opaque columns, so the wall clamp in `character-view.ts` uses them. Unit test `opaque-span.test.ts`. Left: a real-game screenshot at both walls; the 80 px legacy strips are unboxed and unchanged (unmeasured). No src/core change.

Status: view side done (opaque-span.ts, opaque-scan.ts); remaining: real-game screenshot at both walls. (triaged 2026-11-27)

2026-11-28: real-game wall check done (new spec tests/e2e/wall-tuck-shots.spec.ts, attaches both shots; passed on the PC short lane). Fiara-line boxed hero (Sindarosa) pressed at the left and right walls: art is flush with the screen edge, wing tip visible, no gap and no clip. Box edge is asserted within -0.5..8 px of the wall. Legacy 80 px strips unchanged. Shipped: opaque-span measure + boxSpanX wall clamp, verified in the real game.
