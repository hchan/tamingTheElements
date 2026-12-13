---
status: done
added: 2026-12-12
priority: low
---

# Remove orphaned sky-dust module

`src/game/fx/sky-dust.ts` lost its only caller (`paintSkyDust` in tall-fills.ts) in ecee218e2 "Remove arena tall view"; only tests touch it now.

- **Files:** src/game/fx/sky-dust.ts, src/game/fx/sky-dust.test.ts (delete)
- **Goal:** delete both. First check `rgbCsv` (color-css.ts) and `TAU` (tau.ts) still have other users. No doc names the file.
- **Acceptance:** `git grep -n "sky-dust\|paintSkyDust" -- src tests docs` is empty; gate:fast green.
