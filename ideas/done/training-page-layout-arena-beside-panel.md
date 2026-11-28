---
status: done
added: 2026-11-28
---

# Training page layout: arena and panel on one screen

## Goal
At 1280x720 the Training arena fills the viewport under the heading, so the panel and keys display sit below the fold. Put the panel and the held-keys display beside or over the arena (src/ui/styles/training-panel.css) and screenshot it.

## Sim-blocked
no

## Shipped
2026-11-28: src/ui/styles/training-layout.css (new, wide screens only): arena left at 16:9, panel, keys display and Back in a 360px column right; spec asserts both fit inside 720 px. Screenshot .scratch/training-page-layout-arena-beside-panel/training-1280x720.png.
