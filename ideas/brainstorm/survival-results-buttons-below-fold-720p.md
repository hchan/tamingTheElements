---
status: idea
priority: low
sim: no
added: 2026-12-15
---

# Survival results: buttons after Rematch below the fold at 1280x720

After survival-share-line-fold the share row and Copy result fit, but Rematch sits at the bottom edge and the buttons after it (Change, Download replay) are likely off-screen. Tighten the layout in src/ui/styles/match-end.css (smaller hero/title block) and extend the bounding-box check in tests/e2e/versus-survival.spec.ts to all action buttons.
