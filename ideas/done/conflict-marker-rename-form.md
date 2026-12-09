---
status: done
added: 2026-12-08
sim: no
size: S
priority: medium
---

# Conflict-marker check misses git's 8-character rename-conflict form

`hasConflictMarkers` and `CONFLICT_MARKER_GREP` need exactly 7 marker characters, so the `<<<<<<<< HEAD:path` form (rename conflicts) slipped into ideas/done/e2e-robustness.md. Widen to 7 or more, resolve the file, add a repo-wide no-markers test.
