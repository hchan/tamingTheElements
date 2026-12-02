---
status: done
added: 2026-12-01
---

# Drop unused exports in training panel model, clip, dummy

## Problem

Exports in src/game/app/training-panel-model.ts, training-clip.ts and training-dummy.ts were not imported by any other file, which widens the public surface of src/game/app for nothing.

## Proposed fix

Drop the `export` keyword from the unused names in src/game/app/training-panel-model.ts, training-clip.ts and training-dummy.ts.

## Test

No test added; typecheck, lint and the existing tests cover the change.

Done: dropped `export` on GHOST_CHOICES, GhostChoice, GHOST_LABELS, TrainingPanelResult, ClipSlotAction, ClipControllerHost, ClipController, MAX_CLIP_TICKS (no outside uses; tsc -b clean).
