---
status: done
sim: no
size: S
added: 2026-12-08
---

# Registry keys: Hud.ts and terrain-view.ts use the banner-lanes constants

Follow-up of registry-keys-use-banner-lanes. Hud.ts used the raw 'tte.banner' and terrain-view.ts the raw 'tte.cut'; they now use BANNER_KEY and cutUp from src/game/hud/banner-lanes.ts. first-run-hint.ts keeps its literals on purpose (keeps banner-lanes out of that chunk; a test pins them).
