---
status: done
added: 2026-12-08
sim: no
size: S
---
# clamp01-reuse-fx-c

Replace inline `Math.min(1, Math.max(0, X))` / `Math.max(0, Math.min(1, X))` with `clamp01(X)` (src/game/views/pose-math.ts) in
src/game/fx trap-fx, trap-life-pips, status-ring, status-fx, hazard-look, weather-particles, weather-fx, hit-mark, terrain-view-consts
and src/game/views tag-entry, idle-motif, pose-math. Leave clamps with other bounds and three-argument min forms. Behaviour identical.
