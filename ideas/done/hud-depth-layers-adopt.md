---
status: done
sim: no
size: S
added: 2026-12-08
---

# HUD depth layers: adopt hud-depths constants

Replace the `setDepth(101)` and `setDepth(102)` literals in hud-combo.ts, hud-life-row.ts and hud-status-chips.ts with `HUD_TEXT` and `HUD_LABEL` from `./hud-depths`. Numbers unchanged.
