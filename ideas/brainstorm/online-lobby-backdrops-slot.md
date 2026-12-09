---
status: idea
priority: low
added: 2026-12-09
---

# Online-lobby backdrops: add a splash slot and integrate the approved art

The art session staged art-director-approved online-lobby backdrops in `~/claudetmp/art-staging/` (1536x640): `splash_online_air_69021`, `splash_online_earth_69031`, `splash_online_fire_69002`. Water needs a revise (queued on the art side). No shipped slot exists for an online backdrop yet.

## Progress

- DONE slice (splash-intro-online-groups, 2026-12-09): `online` and `intro` groups in splash.json, four elements each (water = 69112 revise, approved), webp, licence, approval, test requiring all four cells.
- (was open, now done) add an `online` group to `public/assets/img/splash/splash.json`, integrate the approved cells as `online-<element>.webp` (pattern: commit 431f9c9ee and the vs-earth integration), with approval and licence records and a splash-integrate test.
- OPEN slice: wire the Online lobby screen to show the backdrop (src/ui, E2E screenshot needed); water revise is now approved, so unblocked. Also open: wire the arena intro (`intro` group).
- DONE slice (splash-hero-group, 2026-12-09): `hero` group in splash.json, four elements (splash_hero_*_71xxx), webp, licence, approval under the real staged filenames, test.
- (settings group now DONE, see below; screen wiring still open: hero select, settings, online lobby, arena intro; src/ui, E2E screenshot needed)
- DONE slice (online-lobby-backdrops-settings-splash, 2026-12-09): `settings` group in splash.json, four elements from the staged splash_pause_* PNGs (air 72022, fire 72002, earth_b 72033, water_b 72014), webp, licence, approval under the real staged filenames, test; integrate.ts maps `splash_pause_` to the `settings` slot. Follow-up: the water lower third is mid-teal and may need a CSS darkening gradient. Screen wiring (hero select, settings, online lobby, arena intro) is still open.
- DONE slice (online-lobby-backdrops-credits-splash, 2026-12-09): `credits` group in splash.json, four elements from the staged splash_credits_* PNGs (air_b 73023, earth 73031, fire_b 73003, water 73012), webp, licence, approval under the real staged filenames, test; integrate.ts accepts the `credits` slot (the `_b` tag was already accepted). Screen wiring (credits screen) still open.
- DONE slice (online-lobby-backdrops-loading-splash, 2026-12-09): `loading` group in splash.json, four elements from the staged splash_loading_* PNGs (air 74022, earth 74032, fire_b 74004, water 74011), webp, licence, approval under the real staged filenames, test; integrate.ts accepts the `loading` slot. Screen wiring (loading screen) still open.
