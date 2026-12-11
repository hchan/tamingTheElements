---
status: idea
added: 2026-12-10
sim: no
priority: low
blocked-by: owner
---

# Delayed hyper core export

Goal: training-frame-data delayedHyperFrameData is dead until DELAYED_HYPER_* is exported through the frozen src/core/index.ts; needs an owner decision to unfreeze that export.

Files: src/core/index.ts (frozen), the training frame-data module.

Test: Test that delayedHyperFrameData returns data for a delayed hyper.

Acceptance: DELAYED_HYPER_* is exported and delayedHyperFrameData is live. Blocked on the owner.
