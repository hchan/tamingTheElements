---
status: done
priority: low
added: 2026-12-08
---

# MvC super jump cue slice

Goal: a presentation cue for the dark super jump, view and audio only. `RenderArcade.superJump(id)` (read-only, wraps `isSuperJump`) lets `pickCues` play the dash whoosh at SUPER_JUMP_PITCH (0.6) and SUPER_JUMP_GAIN, and `DefenceFx` draw a violet launch ring (static under reduced motion). The dash announces no live-region line, so none was added. Tests: tests/repo/super-jump-cue.test.ts, src/game/audio/arcade-cues.test.ts, src/game/fx/defence-fx.test.ts. Parent: ideas/brainstorm/mvc-dash-roll-cancel.md (remaining: training frame data, go-live).
