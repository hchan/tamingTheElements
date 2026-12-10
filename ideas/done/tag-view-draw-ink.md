---
status: done
sim: no
size: S
added: 2026-12-08
---

# tag-view-draw uses HUD_INK and HUD_EDGE_DIM

Replace the raw 0x0a0806 and 0x6b6558 literals in src/game/hud/tag-view-draw.ts and its test with the named constants from ./hud-math.
