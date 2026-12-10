---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Menu keys ignore key auto-repeat

Holding Escape skipped more than one screen and holding Space re-clicked a focused link. `installMenuKeys` now ignores `e.repeat` for both (same rule as pause-escape-repeat-keeps-paused and garrison-row-key-repeat).
