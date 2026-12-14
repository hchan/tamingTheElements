---
status: done
added: 2026-12-10
sim: no
priority: low
---

# Delayed hyper core export

Goal: training-frame-data delayedHyperFrameData is dead until DELAYED_HYPER_* is exported through the frozen src/core/index.ts; needs an owner decision to unfreeze that export.

Files: src/core/index.ts (frozen), the training frame-data module.

Test: Test that delayedHyperFrameData returns data for a delayed hyper.

Acceptance: DELAYED_HYPER_* exported (done 2026-12-14); the training frame-data default reads it (row stays hidden while DELAYED_HYPER_ENABLED is false).
