---
status: done
added: 2026-12-08
sim: no
size: S
---

# Dedupe the tour test setup constant

Three tests under src/ui/screens (tour-map.test.ts, tour-map.dom.test.ts,
tour-select.dom.test.ts) each define the same `LOC` element list. Move one copy
into `tour-testkit.ts` and import it; assertions and test counts stay unchanged.
RACES exists in only 2 files (tour.dom, tour-pick.dom), so it is left alone.
