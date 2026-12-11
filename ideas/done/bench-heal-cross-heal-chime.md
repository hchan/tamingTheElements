---
status: done
priority: low
added: 2026-12-08
---

# Bench heal cross-heal chime

In `pickCues` (src/game/audio/arcade-cues.ts) an `otPulse` with heal 1 and source != id plays the `heal` cue at 0.6 gain (`CROSS_HEAL_GAIN`), so the bench heal (heal-fx drops benched fighters) is audible. Self-mending and DoT pulses stay silent; `otPulse` stays in SILENT with a reason naming the one heard case.

Decision: mending ticks (every 50 ticks for 250) also chime. Instant and tick pulses carry identical fields, so telling them apart needs state; a soft 0.6 chime once a second for 5 s is judged acceptable. Revisit if noisy.

Tests: cross-heal plays heal, self-source and heal 0 play nothing, SILENT sweep green; mutation (flip the source test) fails them.
