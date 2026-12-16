---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Hazard warning lines go through the Announcer

`mountHazardView` made its own `role="status"` div, bypassing the throttled Announcer. It now takes `say` (passed from `arena-lazy-views.ts`, as for `mountTerrainView`) and sends `{key: 'hazard<kind>', important: false}` on each warning onset. The private div is gone; `tests/e2e/stage-hazards.spec.ts` now reads `#liveRegion` (not run here; the announcer spaces lines 1.5 s apart, so check it on the nightly).
