---
status: done
added: 2026-12-29
priority: medium
size: S
sim: no
class: bug
---
# Rockfall strike shake repeats while the strike tick is held

A fight paused (or a replay held) on the exact rockfall strike tick kept shaking the screen: the hazard view redraws every frame and asked for the shake on each frame of that tick, so it restarted as soon as it ended.

## Outcome

`src/game/fx/hazard-view.ts` now shakes on the first frame of the strike only. Test: `src/game/fx/hazard-view.test.ts` (fails on old main). The 100-300 ms hit shakes are started once per sim event and simply run out under pause, so they were left alone.
