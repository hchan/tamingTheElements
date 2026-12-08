---
status: done
added: 2026-12-08
sim: no
size: S
---

# Unexport fx apply helpers

Drop `export` (keep declaration) on functions in src/game/fx used only inside their own file: applyKoCollapse, applyKoFallback, applyVictoryStill, applyChipBurst, sceneIsLive, gradeEnabled, chevronPass, weatherText. No behaviour change.
