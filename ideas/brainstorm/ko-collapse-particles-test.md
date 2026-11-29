---
status: idea
added: 2026-11-29
sim: no
size: S
blocked-by: none
Files: src/game/fx/ko-collapse-particles.dom.test.ts
---

# Tests for koParticles, particleEl and REST_ALPHA

koParticles has no randomness so exact output can be asserted. Pure test addition: no behaviour change, no src/core edit. Acceptance: the new test passes and fails when the covered behaviour is mutated; `gate:commit` passes.
