---
status: done
added: 2026-12-01
sim: no
size: S
---

# Training hitbox overlay: null `add` on a shut-down scene

PC run of tests/e2e/training-panel.spec.ts hit a page error `Cannot read properties of null (reading 'add')` from the hitbox overlay during Training mount. The overlay is mounted from a dynamic import `.then`, so the Arena scene can already be shut down or destroyed (Ghost click restarts the match). Guard in `mountHitboxOverlay` by scene status; test with a destroyed-scene stub.
