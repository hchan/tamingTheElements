---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Mutation probe of input, a11y and audio helpers, round 3 (2026-12-16)

Method as mutation-probe-hud-helpers-1216.md: flip one condition or constant, run the new test, expect red, `git checkout -- <file>`.
Modules (6): input/stick-flick, input/gamepad (stickCommand, down, commandFromPad, pauseEdge), audio/hit-variety, audio/sound-map,
audio/white-noise, a11y/canvas-label, audio/hero-voice (heroTune, heroCueOf). 19 mutations; 17 red at once, 2 green
(`x <= -deadzone` left stick, white-noise 1.0 cap) got cases in src/game/input/input-a11y-audio-3-mutation-probes.test.ts and are now red.
One equivalent: heroOfSprite `sprite in HERO_VOICES` guard (every character sprite is a HERO_VOICES key), left untested.
No production edits kept; no src/core.
