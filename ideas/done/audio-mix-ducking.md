---
status: done
added: 2026-12-01
---

# Audio mix ducking: super cut-in and low-life heartbeat

The stage music now dips under two more triggers, reusing the KO cut's `duckUntil` path (manager `updateDuck`, `DUCK_GAIN` 0.4 times the music slider):

- Super cut-in: the manager's own duck lasted 600 ms but the cut-in freezes the sim 40 ticks (800 ms). `SUPER_STARTED` extends `duckUntil` by `SUPER_DUCK_MS` (800).
- Low-life heartbeat: each beat extends `duckUntil` by `BEAT_DUCK_MS` (350), so the music dips under the lub-dub and returns before the next beat (the gap is at least 600 ms).

`arcade-audio.ts` now calls `audio.updateDuck()` after extending the windows (before the KO cut override), so the dip applies on the same tick and keeps the volume slider. `stage-music-player.ts` needed no change: it plays on the music bus, whose gain carries the duck. Tests: `describe('music ducking')` in `arcade-audio.test.ts` (2 of them fail without the change).

Follow-up: the dip is a step, not a ramp (same as the KO path); a short `setTargetAtTime` ramp would be smoother but needs the manager's GainLike to grow an AudioParam method.
