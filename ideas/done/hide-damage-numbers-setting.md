---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Hide damage numbers setting

Settings > Display has a device-local "Show damage numbers" checkbox (`tte.damageNumbers`, `src/game/platform/damage-numbers-setting.ts`).
Off: the Hud skips `HudNumbers.draw` and `boxes()` is empty. A real-game screenshot is a follow-up.
