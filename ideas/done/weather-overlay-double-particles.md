---
status: done
added: 2026-11-29
sim: no
size: S
---

# Weather overlay may double ambient particles

Weather phase 1 (branch d19ee92ea) draws ambient particles and overlay layers for the same state, so particles may double up. Fix after viewsReady lands (arena-views-ready-stays-false) and take the owed `ambient-overlay-state.png` shot to verify.
