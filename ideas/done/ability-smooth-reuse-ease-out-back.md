---
status: done
added: 2026-12-08
sim: no
size: S
---

# ability-smooth: reuse easeOutBack from pose-math

`src/game/fx/ability-smooth.ts` had its own `easeOutBack`, identical maths to the one in `src/game/views/pose-math.ts` (its only caller, `meleeGrowIn`, always passes a finite t >= 0). Delete the local copy and import the shared one. Keep the local `clamp01` (maps NaN/Infinity to 0 on purpose). Add a test for the grow-in scale at half and full grow time.
