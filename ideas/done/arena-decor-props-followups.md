---
status: done
added: 2026-12-01
sim: no
size: S
---

# Arena decor props: art-director follow-ups

The art-director approved the decor props (src/game/fx/terrain-tiles.ts) with these follow-ups.

- a. Earth: cut the prop count by about 30-40%, desaturate the bright green sprouts to the muted palette, keep the central 40% band around the crystal clear.
- b. Air: replace the ring and wave-dash glyphs (UI-icon look at the right edge) with natural terrain (wind-scoured stones, frost-grass or snow tufts) at lower opacity.
- c. All stages: a 24 px keep-out margin around hazard plate rects (fire prop near 540,490 and water pad near 470,355 were tight to plates). The fighters' lane is not modelled yet (plates only).
- d. Water: lily pads look flat and cartoony; add a subtle texture or shadow.

Test: terrain-tiles unit test pins the keep-out margin and the lower earth count. Shots: all four stages re-shot with arcade-stage-floors.spec.ts.
