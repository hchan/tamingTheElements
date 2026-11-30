---
status: done
added: 2026-11-28
---

# Mount the SF training panel in the menu

## Goal
Add a menu entry that mounts `src/game/app/training-panel-view.ts`, with a new `training-panel.css` for its styling, plus a read-only input display (current directions and buttons) inside the panel.

## Why
The training panel view exists but players cannot reach it. A mounted panel with an input display makes it usable for practice and for QA of input handling.

## Size
Medium (about 4 files: menu wiring, training-panel-view.ts, new training-panel.css, a dom test).

## Sim-blocked
no

## Shared files
Menu entry list; `src/main.css` only if styles are not split out (use training-panel.css). The player-facing words rule applies to the entry label.

## Shipped
2026-11-28: Help > Training (`#training`, lazy chunk `src/game/app/training.ts`) mounts the training panel plus a read-only held-keys display (`training-input-model.ts`), styled in `src/ui/styles/training-panel.css`; dom test `training.dom.test.ts`, long-gate spec `tests/e2e/training-panel.spec.ts`. The panel is not yet wired to a live match (see follow-ups).
