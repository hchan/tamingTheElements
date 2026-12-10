---
status: done
priority: low
added: 2026-12-08
---

# Bleed over-time kind slice (hot-dot-bleed-kind-slice)

Added OtKind.bleed (status 21, 1 HP x stacks every 25 ticks for 100 ticks, refresh stacks to cap 3, cleansable, 1 HP floor) to the withOverTime system. Rock Pellet rider is data-flagged off (BLEED_ENABLED false), so goldens and balance stay +0.0pp; no SIM_VERSION bump. Static (air) and HoT remain in hot-dot-abilities.
