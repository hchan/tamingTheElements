---
status: done
added: 2026-11-30
---

# Unit test for chromatic-filter-impl

`src/game/fx/chromatic-filter-impl.ts` (ChromaticSplit controller, FilterChromaticSplit render node, `addChromaticSplit`) has no unit test. Cover the amount-to-uniform mapping, node registration once per renderer, the no-WebGL path and the fragment shader template pragmas, using fake Phaser objects (no GPU).
