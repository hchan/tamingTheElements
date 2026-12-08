---
status: done
added: 2026-11-30
sim: no
size: S
parent: audio-and-music
---
# Stage music score (pure data)
The music bus and its Settings slider exist but no music plays. Add `src/game/audio/stage-music-score.ts`: per-element (fire, water, air, earth, void) tempo, scale and a looped note pattern (bass + pad), and a pure `stepsFor(element, fromMs, toMs)` returning the notes to schedule in that window. Unit test pins determinism, seamless looping and distinct elements. Not wired (see stage-music-play). Files: 2 new. No assets, no src/core.
