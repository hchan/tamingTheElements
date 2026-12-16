---
status: done
added: 2026-12-16
priority: low
---

# ffSet helper for the ?ff= list parse

The `?ff=` list parse was copied in five places (arcade-pick, cutin-gate, bar-groups, fps-overlay, flags). One import-free `ffSet(search)` in `src/game/platform/ff-list.ts` now serves them all; `parseUiFlags` builds the URLSearchParams once.
