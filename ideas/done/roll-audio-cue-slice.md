---
status: done
priority: low
added: 2026-12-08
---

# Roll audio cue (roll-audio-cue-slice)

A `dashed` event during a roll plays the dash whoosh at its own pitch (0.85x) and gain (1.15), via a `rolling` parameter on `pickCues` (src/game/audio/arcade-cues.ts), wired through `addArcadeLayer` and `mountArcadeAudio` and gated by `ROLL_ENABLED` in arcade-setup, so nothing extra plays while the roll is off. A super jump keeps its own 0.6x cue. No sim change.
