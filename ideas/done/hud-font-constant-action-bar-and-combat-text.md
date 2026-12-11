---
status: done
added: 2026-12-08
sim: no
size: S
---

# HUD font constant in action-bar-view and combat-text

Use `HUD_FONT` from `./hud-ctx` instead of the typed-out serif string in `src/game/hud/action-bar-view.ts` (3 places) and `src/game/hud/combat-text.ts` (`COMBAT_FONT`). Visible output unchanged.
