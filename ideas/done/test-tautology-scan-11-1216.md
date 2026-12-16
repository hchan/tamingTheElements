---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Tautology scan 11

Scanned src/game/{net,audio,assets,platform,input,a11y,replay} tests not covered by scans 6-10. Added non-empty guards before `every`/for-of loops that could pass vacuously: stage-music-player (2), load-list, arcade-audio, white-noise, rime-urchin-cue, stage-music-score, arcade-cues. Proven by emptying the filter (load-list, arcade-cues): the new guards fail.
