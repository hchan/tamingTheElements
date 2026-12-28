---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: visual
---
# The first-fight tips card leaves the fighters visible and stays on screen in small desktop windows

## Goal

A new player in a small desktop window sees both fighters, reads the whole tips card and reaches its button, with one or two
players. Known: at 800x1000 the card covers most of the fighters until dismissed; windows 500 px tall or less and small
two-player windows were never looked at. Desktop windows only. 1280x720 stays as it is unless it is also wrong.

## Files

- `src/ui/styles/main/10-help-first-run.css`
- `src/game/app/first-run-hint.ts`
- `src/game/app/arcade-keys-hint-layout.dom.test.ts`
- `src/game/app/first-run-hint-card.dom.test.ts`
- `docs/qa/tips-card-small-windows-1228-800x1000.png`
- `docs/qa/tips-card-small-windows-1228-900x450.png`

## Outcome

Done 2026-12-28. In tall windows (800x1000, and half-screen ones such as 960x950) the card now stands in the empty band under the
arena. In windows 500 px tall or less it is the one-line form just above the action bar, on one row where the box is wide enough.
1280x720 is unchanged. In short windows the card still covers the fighters' feet with the two-player bars or a 1000x500 window.

Pictures: `docs/qa/tips-card-small-windows-1228-800x1000.png`, `docs/qa/tips-card-small-windows-1228-900x450.png` (both two
players). Tests: `src/game/app/arcade-keys-hint-layout.dom.test.ts`, `src/game/app/first-run-hint-card.dom.test.ts`. The picture
spec was temporary (16 passed on the PC) and is not kept, so no e2e test was added.

Not solved: at Display Size Smallest in a window 450 px tall the card still covers the fighters (both action bars leave no room
in the 500x281 picture). Not tried: other browsers, pad-button card text in these windows, Display Size Smallest in half-screen
windows, and windows between 800 and 900 px tall that are about as wide as tall.
