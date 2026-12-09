---
status: idea
priority: low
added: 2026-12-09
---

# Online-lobby backdrops: add a splash slot and integrate the approved art

The art session staged art-director-approved online-lobby backdrops in `~/claudetmp/art-staging/` (1536x640): `splash_online_air_69021`, `splash_online_earth_69031`, `splash_online_fire_69002`. Water needs a revise (queued on the art side). No shipped slot exists for an online backdrop yet.

## Progress

- OPEN slice: add an `online` group to `public/assets/img/splash/splash.json`, integrate the approved cells as `online-<element>.webp` (pattern: commit 431f9c9ee and the vs-earth integration), with approval and licence records and a splash-integrate test.
- OPEN slice: wire the Online lobby screen to show the backdrop (src/ui, E2E screenshot needed); only after the water revise is approved.
