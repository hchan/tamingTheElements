---
status: done
added: 2026-12-08
sim: no
size: S
---

# Share the colour-to-CSS helpers in src/game/fx

`hex(c)` was defined in weather-paint.ts and terrain-chip-icons.ts (and as `css` in victory-still.ts); the "r,g,b" string was built inline in sky-dust.ts and terrain-floor.ts and as `hexA` in terrain-ambient.ts. Put one `hex`, `rgbCsv`, `rgbaCss` in src/game/fx/color-css.ts with a unit test pinning the outputs; behaviour identical.
