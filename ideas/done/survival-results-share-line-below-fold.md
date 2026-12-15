---
status: done
priority: low
sim: no
added: 2026-12-14
---

# Survival results: share line and Copy result sit below the fold at 1280x720

Seen in the survival-share-line-screenshot shot: the Survival share line is at the bottom edge and the Copy result button is cut off at 1280x720. Move the row above the buttons or tighten the layout. Files: src/game/app/arcade-versus.ts results view, CSS. Acceptance: row and button fully visible at 1280x720, extend tests/e2e/versus-survival.spec.ts with a bounding-box check.
