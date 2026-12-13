---
status: done
added: 2026-12-13
priority: low
---

# REPO-MAP tests/ subfolders check

The `tests/` row of docs/REPO-MAP.md missed `tests/sim/` and `tests/support/`, and tests/repo/repo-map.test.ts only checked subfolders of
`src/core` and `tools`. The test now also checks `tests/` subfolders, and the row describes both.
