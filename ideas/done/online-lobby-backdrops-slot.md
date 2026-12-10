---
status: done
priority: low
added: 2026-12-09
---

# Online-lobby backdrops: add a splash slot and integrate the approved art

The art session staged art-director-approved online-lobby backdrops in `~/claudetmp/art-staging/` (1536x640): `splash_online_air_69021`, `splash_online_earth_69031`, `splash_online_fire_69002`. Water needs a revise (queued on the art side). No shipped slot exists for an online backdrop yet.

## Remaining (trimmed 2026-12-10)

Shipped (all in done/): the `online`, `intro`, `hero`, `settings`, `credits` and `loading` groups in splash.json, four elements each, webp, licence, approval and tests (splash-intro-online-groups, splash-hero-group, online-lobby-backdrops-settings-splash, online-lobby-backdrops-credits-splash, online-lobby-backdrops-loading-splash). Checked on main: src has no screen reading these slots yet (only help-backdrop.ts uses loadSplashIndex).

- Online lobby, Settings and Credits headers wired (done/online-lobby-backdrop, done/about-settings-backdrop). OPEN: wire hero select, loading and arena intro screens via `loadSplashIndex`/`applyBackdrop`. Real-game screenshots of Online, Settings and Credits still owed.
- Progress 2026-12-10: loading screen wired (done/loading-screen-splash-backdrop). Hero select was done in done/hero-panel-splash-backdrop. Arena intro: no DOM screen exists (see done/online-lobby-backdrops-arena-intro); nothing open.
