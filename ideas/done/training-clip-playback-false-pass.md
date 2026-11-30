---
status: done
added: 2026-11-29
sim: no
---

# Training clip spec can false-pass on knockback drift

`tests/e2e/training-clip.spec.ts` detects playback by any character moving, so knockback drift (or any unrelated motion) could pass it even when the recorded clip is not driving input.

Do next: assert that the recorded input drives the movement, for example compare the mover and direction against the clip's recorded inputs, and show the spec fails when playback is disabled. Acceptance: the spec goes red with playback off and green with it on.

Done 2026-11-29 (training-clip-strict): the spec now finds the player as the character that moved right while KeyD was recorded, then requires the other character (the dummy) to move left by 8 or more (mirrored clip) while the idle player stays within 8 px.

Evidence: playback on, 1 passed (13.1s), `e2e ran on: Mac (fallback: PC busy (load)) -> exit 0`. Playback forced off in TrainingDummy (`|| true`, reverted): 1 failed, "timed out after the action timeout waiting for the dummy to move left under clip playback", `e2e ran on: Mac (fallback: PC busy (load)) -> exit 1`.
