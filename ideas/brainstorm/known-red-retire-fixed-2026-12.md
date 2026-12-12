---
status: idea
added: 2026-12-11
sim: no
size: S
priority: high
---
# Retire fixed known-red records (2026-12)

All 7 records in tools/ci/known-red.json point at ideas already in ideas/done (responsive, roster24-shot ouroth, tour-tile-name-size, pseudo3d-orbit, hero-unselect, keyboard #help trap, picker-bar). Rerun those specs 3 times on the PC through the e2e router and retire every record whose test passed in all 3 runs; keep and document any that failed even once.

Progress 2026-12-11: run 1 of 3 blocked, `e2e ran on: nowhere -> exit 94` (PC down, ssh timeout; no Mac fallback by rule). No records retired; rerun when the PC is up.
