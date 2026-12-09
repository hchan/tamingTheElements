---
status: done
added: 2026-12-01
---

# idle-motif e2e: walking motifRot 0.507 against < 0.5

tests/e2e/idle-motif.spec.ts "a walking hero has no motif" saw 0.507 from 400 ms after the key press.

Finding: the fade is not slow. The pose layer weights the motif by (1 - move) and move eases in with tau 60 ms while walking, so 400 ms
into a walk the sway is under 0.02 deg. 0.507 is the standing sway (peak 1.5 deg), so the hero had not started walking yet: under SwiftShader
the walk starts a variable time after the key press. The spec sampled too early.

Fix: the spec waits until the sway has stayed under 0.05 for 200 ms, then samples 1 s (still fails if the fade is broken, via the 5 s wait
running out and the peak check). The fade timing is pinned in src/game/views/idle-motif.test.ts through the new MOVE_IN_TAU_MS / MOVE_OUT_TAU_MS
constants in pose-math.ts (behaviour unchanged, 60 / 140). Reverting the constant to 120 fails the unit test.
