---
status: done
added: 2026-12-13
priority: low
---

# herotile-focus-outline-not-zero

.heroTile:focus-visible now uses outline: 2px solid transparent instead of outline: 0, so forced-colors repaints the ring. No change in normal mode. Pinned by tests/repo/forced-colors-menu-css.test.ts.
