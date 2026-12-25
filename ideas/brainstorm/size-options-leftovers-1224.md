---
status: idea
priority: low
added: 2026-12-24
sim: no
size: S
---

# size-options-leftovers-1224

Goal: what `size-options-truth-check-1224` found and did not fix. Items 1 and 2 were read from the code; the rest were seen in pictures from the PC run.

1. The pause dialog ignores Settings > Display > Size. It is mounted on `document.body`, outside `#app`, so it keeps the 16px body font while the menus grow (about 28px at Largest in a 1280px window). It fits at 640x360 today and has no `max-height` or scroll, so a bigger font needs a measurement there (200% zoom). Files: `src/ui/styles/main/02-menu-controls.css`, `src/game/a11y/pause-dialog.ts`.
2. The small-window text boost in the fight (`phoneBoost`, `coreDisplayWidth` in `src/game/boot/viewport.ts`) is read when most labels are created. A window resized or zoomed during a fight so the drawn width crosses 900 CSS px keeps the old label sizes until the next fight. Files: `src/game/hud/*`.
3. 640x360 (200% zoom), both pickers: the "More below" pill covers part of the Back button's label (the button still takes the click).
4. 640x360 World Tour picker: the action bar wraps to two rows and leaves a small scrolling area above it.
5. 640x360 Smallest: the first-fight card's heading is cut at the top (`src/ui/styles/main/10-help-first-run.css`).
6. 640x360 Smallest Versus: a team row's stats line (`span.tsStats`) is cut off with an ellipsis.
7. 640x360 Versus: some hero names are wider than their tile (about 35px) and are cut.
8. 1280x720 Smallest and 1024x768 Versus: the "Suggested" badge pokes a few pixels out of its team box.
