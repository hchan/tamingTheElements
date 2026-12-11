---
status: done
added: 2026-12-08
sim: no
size: S
---
# Use LOGICAL_HEIGHT instead of local ARENA_H in fx views

stage-ambient-view.ts, ambient-weather-view.ts and defence-draw.ts each define a local `ARENA_H = 720`. Replace with `LOGICAL_HEIGHT` imported from ../boot/viewport. Behaviour identical.

Acceptance: no local `ARENA_H = 720` in those three files; existing fx tests pass unchanged.
