---
status: done
sim: no
size: S
added: 2026-12-08
---

# fx serif font constant

The literal `'Georgia, "Times New Roman", serif'` is repeated in 7 files under src/game/fx. Add leaf `src/game/fx/fx-font.ts` exporting `SERIF_FONT`, import it everywhere, and pin it with `tests/repo/fx-serif-font-single-source.test.ts`. The leaf is not named terrain-* so the terrain chunk rule in vite.config.ts is untouched.
