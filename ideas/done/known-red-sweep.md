---
status: done
added: 2026-11-28
---

# Known-red sweep

Reconcile `tools/ci/known-red.json` with reality: read the newest nightly and PC-gate status files, add a known-red entry (with an idea link) for each unrecorded red that has no small fix, fix the small ones, and remove entries whose spec now passes (repeat runs through the e2e router only).

Shipped: removed 4 passing entries (perf, pseudo3d-orbit, tour-tile, combo-anchor), widened roster24-shot (brazgor flaked too), added 8 online-result entries (deterministic arena-top red) and re-linked status-ring (fails 4 of 4); help-controls, hero-unselect, keyboard, picker-bar and responsive pass on main so need no entry.
