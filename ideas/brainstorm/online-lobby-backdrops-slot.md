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
- OPEN slice: `settings` group. Only air_72022 and fire_72002 are approved; add it after the earth and water revises are approved, then wire screens (hero select, settings, online lobby, arena intro; src/ui, E2E screenshot needed).
