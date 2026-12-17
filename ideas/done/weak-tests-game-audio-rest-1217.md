---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---
# Weak tests: remaining game audio and scene tests

Pinned in src/game/audio/element-sfx.test.ts: the voice-limit test now expects
`floor(MAX_SFX_VOICES / VOICES.water.cleanse.length)` accepted cues (4) and the live-voice
check expects `VOICES.fire.hit.length` (2) active voices. Both derive from the data, so
retuning notes does not break them. Shown to fail with the limit check changed to
`MAX_SFX_VOICES + 3` (expected 5 to be 4), then reverted.

Skipped:
- arcade-audio.test.ts: `nodes > 0` is 55 here (1 + 3 per voice), set by cue layer counts that audio batches change, and the counter is module-global.
- arcade-cues.test.ts: the Classic-only list length just restates the SimEventKind enum.
- arena-setup.test.ts: oscillator count `made` depends on score note counts.
- gem-cues, ash-maw-cue, element-sfx per-layer `> 0` checks: range invariants (frequency, gain, ms), not counts.
- stage-music-score / stage-music-player: `length > 0` and `liveNodes > 0` depend on note and node counts that audio batches change.
- board-scene.dom.test.ts: `fillRect` call count depends on art/draw batches.
- arcade-audio-cues.test.ts: no weak assertions.

Still-weak files:
- src/game/audio/arcade-audio.test.ts
- src/game/audio/arcade-cues.test.ts
- src/game/audio/stage-music-score.test.ts
- src/game/audio/stage-music-player.test.ts
- src/game/audio/gem-cues.test.ts
- src/game/audio/ash-maw-cue.test.ts
- src/game/scenes/arena-setup.test.ts
- src/game/scenes/board-scene.dom.test.ts
