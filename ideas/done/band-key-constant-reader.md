---
status: done
sim: no
size: S
added: 2026-12-08
---

# BAND_KEY constant for the 'tte.band' registry key

The raw string 'tte.band' is repeated in weather-view.ts, super-view.ts, super-view-parts.ts and weather-view.test.ts. Add BAND_KEY next to CUT_KEY and BANNER_KEY in src/game/hud/banner-lanes.ts and use it. first-run-hint.ts keeps its literals on purpose (chunk size).
