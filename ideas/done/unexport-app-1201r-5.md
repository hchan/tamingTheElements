---
status: done
added: 2026-12-01
---

# Drop unused exports in training panel model, clip, dummy

## Problem

TODO

## Proposed fix

TODO

## Test

TODO

Done: dropped `export` on GHOST_CHOICES, GhostChoice, GHOST_LABELS, TrainingPanelResult, ClipSlotAction, ClipControllerHost, ClipController, MAX_CLIP_TICKS (no outside uses; tsc -b clean).
