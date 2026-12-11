---
status: done
added: 2026-12-11
priority: medium
---

# Echo Resonance Chime, ripple cue slice

Parent: [signature-slot3-echo](../brainstorm/signature-slot3-echo.md) (stays open).

Delivered: `CUES.chimeRipple` (a short soft rising two-sine shimmer) and `ChimeRippleWatch` in `src/game/audio/arcade-cues.ts`, which compares trap slots frame to frame and reports once when a Gust starts carrying `ringIn` (stage 1 to stage 2). `addArcadeLayer` in `src/game/audio/arcade-audio.ts` takes an optional `chimeTraps` provider and plays the cue from it. Tests: `src/game/audio/chime-ripple.test.ts` (plays once on 1 to 2, not repeated, silent for other kinds, no trap or no view).

Open gap: no live feed. The render view cannot tell stage 2 (`armIn` is 0 for both stages); only observation `TrapView.ringIn` can. A render-view stage field needs a `src/core` change. Still open on the parent: painter, Help text, balance retune and the flag flip.
