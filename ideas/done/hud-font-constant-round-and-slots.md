---
status: done
sim: no
size: S
added: 2026-12-08
---

# HUD font constant in round-parts, round-result-view and action-bar-slot-art

`HUD_FONT` (src/game/hud/hud-ctx.ts) is the one HUD font stack, but round-parts.ts, round-result-view.ts and action-bar-slot-art.ts still typed the string out. Replace with the import; visible output unchanged.
