---
status: done
priority: low
sim: no
size: S
added: 2026-12-08
---

# HUD_FONT from SERIF_FONT

`HUD_FONT` in src/game/hud/hud-ctx.ts retypes the serif literal that `SERIF_FONT` (src/game/fx/fx-font.ts) already defines. Derive it: `export const HUD_FONT = SERIF_FONT`, and extend tests/repo/fx-serif-font-single-source.test.ts to scan src/game/hud.
