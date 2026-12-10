---
status: done
added: 2026-12-08
sim: no
size: S
---
# Test cast helpers for training-frame-data and saved-reduce-motion tests

- src/game/app/training-frame-data.test.ts: one file-local `asView(partial): RenderView` helper holds the only `as unknown as RenderView` cast.
- src/game/fx/saved-reduce-motion.dom.test.ts: one local `stubAnimate(fn)` helper holds the only `as unknown as` cast.
- Assertions unchanged.
