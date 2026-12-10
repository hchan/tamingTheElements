---
status: idea
priority: low
added: 2026-12-09
---

# Online-lobby backdrops: add a splash slot and integrate the approved art

The art session staged art-director-approved online-lobby backdrops in `~/claudetmp/art-staging/` (1536x640): `splash_online_air_69021`, `splash_online_earth_69031`, `splash_online_fire_69002`. Water needs a revise (queued on the art side). No shipped slot exists for an online backdrop yet.

## Remaining (trimmed 2026-12-10)

Shipped (all in done/): the `online`, `intro`, `hero`, `settings`, `credits` and `loading` groups in splash.json, four elements each, webp, licence, approval and tests (splash-intro-online-groups, splash-hero-group, online-lobby-backdrops-settings-splash, online-lobby-backdrops-credits-splash, online-lobby-backdrops-loading-splash). Checked on main: src has no screen reading these slots yet (only help-backdrop.ts uses loadSplashIndex).

- OPEN, the one item: wire the screens to show their backdrop via `loadSplashIndex`/`applyBackdrop` (src/game/platform/splash-art.ts), starting with the Online lobby; then hero select, settings, credits, loading, arena intro. src/ui, real-game screenshot needed. The settings water lower third is mid-teal and may need a CSS darkening gradient.
