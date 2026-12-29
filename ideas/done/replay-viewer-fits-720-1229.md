---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Replay Viewer: at 1280x720 the page is taller than the window, and Copy scrolls the fight away

## Goal

At 1280x720, 1366x768 and 1920x1080 the fight and every replay control are on screen together, and Copy does not move the view.

## Files

- `src/ui/styles/replay-share.css`

## Outcome

In a window over 500 px high the arena, the copy and paste row and the control bar now share the window height, so the page
does not scroll. Measured in Chromium with a replay open: page height equals window height at all three sizes and stays
there after Copy; the arena is 1010x568, 1090x613 and 1615x908. Windows 500 px high or less are laid out as before.

Test: `src/game/app/replay-viewer-fit.dom.test.ts`.

Not checked: WebKit and Firefox, recent fights in the bar, a Display Size under 100%, the storage notice.
