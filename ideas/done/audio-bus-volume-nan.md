---
status: done
priority: low
added: 2026-12-08
---

# audio-bus-volume-nan

`AudioManager.setBusVolume` did `clamp01(v)`, and clamp01(NaN) is NaN, so a bad saved setting put NaN into the gain.
Fix in the audio manager only: a non-finite value keeps the last good volume. Test in `src/game/audio/audio-manager.test.ts`.
