---
status: done
priority: low
added: 2026-12-10
---

# Board demo screenshot spec

Parent: board-layer-phaser-scene. `tests/e2e/board-demo-shot.spec.ts` opens `?ff=boardDemo&seed=1`, presses ArrowRight and R (reach preview),
screenshots the canvas and asserts no page errors. Tier P2 in `tools/ci/test-tiers.json` (long gate: visual, about 3 s).
