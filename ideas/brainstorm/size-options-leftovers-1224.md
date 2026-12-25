---
status: idea
priority: low
added: 2026-12-24
sim: no
size: S
---

# size-options-leftovers-1224

Goal: what `size-options-truth-check-1224` found and did not fix. Both were read from the code, neither was seen in a browser.

1. The pause dialog ignores Settings > Display > Size. It is mounted on `document.body`, outside `#app`, so it keeps the 16px body font while the menus grow (about 28px at Largest in a 1280px window). Its CSS also has no `max-height` or scroll, so any change to its size needs a measurement at 640x360 (200% zoom). Files: `src/ui/styles/main/02-menu-controls.css`, `src/game/a11y/pause-dialog.ts`.
2. The small-window text boost in the fight (`phoneBoost`, `coreDisplayWidth` in `src/game/boot/viewport.ts`) is read when most labels are created. A window resized or zoomed during a fight so the drawn width crosses 900 CSS px keeps the old label sizes until the next fight. Files: `src/game/hud/*`.
