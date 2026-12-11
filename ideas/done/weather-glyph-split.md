---
status: done
added: 2026-12-08
---

# Split glyph and paintParticle out of weather-paint.ts

`src/game/fx/weather-paint.ts` was about 390 lines. Move `glyph()`, `paintParticle()` and `GLYPH` into `src/game/fx/weather-glyph.ts`; weather-paint re-exports them so weather-view and tests are unchanged. Behaviour identical; weather-glyph must not import weather-paint (depcruise no-circular).
