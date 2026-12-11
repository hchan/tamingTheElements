---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Versus segment buttons ignore modifier keys

The segmented radio-group keydown handler in src/ui/screens/arcade-versus.ts must return early when alt/ctrl/meta/shift is held (as pick-input.ts and tab-wrap.ts do), so Alt+Arrow (browser Back) is not swallowed.
