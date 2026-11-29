---
status: done
added: 2026-11-29
sim: no
size: S
blocked-by: none
Files: src/game/fx/ko-collapse-particles.dom.test.ts
---

# Tests for koParticles, particleEl and REST_ALPHA

koParticles has no randomness so exact output can be asserted. Pure test addition: no behaviour change, no src/core edit. Acceptance: the new test passes and fails when the covered behaviour is mutated; `gate:commit` passes.

## Progress

- DONE slice: src/game/fx/ko-collapse-particles.dom.test.ts (16 tests; mutations of REST_ALPHA, fill, stagger, rest delay, wisp bottom, spark peak, splat x factor and droplet side each fail it).
