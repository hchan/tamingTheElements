---
status: brainstorm
added: 2026-11-29
---

# Unit test for heldInput in training-input-model.ts

sim: no | size: small | blocked-by: none

src/game/app/training-input-model.ts is only reached through training.dom.test.ts. Add src/game/app/training-input-model.test.ts for heldInput with default and rebound bindings, unknown codes, and several codes for one action. Cover each exported function's normal and edge cases, and mutate one branch to prove a test fails. No source change unless a bug is found (then record it in the report). Do not touch tools/ci/*.json or any file under src/core.
