---
status: idea
added: 2026-11-29
sim: no
---

# Training clip spec can false-pass on knockback drift

`tests/e2e/training-clip.spec.ts` detects playback by any character moving, so knockback drift (or any unrelated motion) could pass it even when the recorded clip is not driving input.

Do next: assert that the recorded input drives the movement, for example compare the mover and direction against the clip's recorded inputs, and show the spec fails when playback is disabled. Acceptance: the spec goes red with playback off and green with it on.
