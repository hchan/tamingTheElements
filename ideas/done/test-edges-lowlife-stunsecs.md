---
status: done
sim: no
size: S
added: 2026-12-08
---

# Edge-case tests for lowLifeStrength and stunSecs

`lowLifeStrength(NaN)` returned NaN and `stunSecs(NaN)` returned `NaNs`. Add edge tests and a `Number.isFinite` guard in each
(`src/game/fx/low-life-vignette.ts`, `src/game/hud/stun-secs.ts`).
