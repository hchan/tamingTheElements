---
status: done
sim: no
size: S
added: 2026-12-08
---

# Round result view: dedupe the bone colour

`ACCENT.draw.css` in src/game/hud/round-result-view.ts repeated the `BONE` string. Move `BONE` above `ACCENT` and reuse it; add a test that the draw title colour equals the bone colour of the other text.
