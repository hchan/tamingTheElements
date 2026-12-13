---
status: done
merge: c0e87afd0
size: S
added: 2026-11-29
---
# Move life-label fitting out of Hud.ts

Move life-label fitting from src/game/scenes/Hud.ts into src/game/hud/life-label-fit.ts; keep setSlimLabel before drawMeter. If the file exists, take life-bar renderer instead.

Acceptance: new unit test of the fit function; PC-only rerun of life-readout and slim-hud specs.
No src/core change. PC-only browser runs; no laptop gates.
