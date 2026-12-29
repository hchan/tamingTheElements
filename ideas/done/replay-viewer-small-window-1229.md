---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Replay Viewer: small windows lose the arena and the input lists, and the chosen speed is forgotten

## Goal

In a window 500 px high or less (200% zoom included) the fight stays large enough to watch and every control keeps doing
what it says. A chosen replay speed stays chosen.

## Files

- `src/game/app/replay-viewer.ts`
- `src/ui/styles/replay-share.css`
- `src/ui/styles/main/02-menu-controls.css`

## Outcome

Seen in a browser at 640x360: with five recent fights the control bar was 232 px of 360 and the arena 228x128. In every
window 500 px high or less "Inputs: on" showed nothing, because the scrolling bar clipped the two lists away.

- The bar of a short window takes at most two fifths of its height and scrolls; the arena at 640x360 is now 380x214.
- The input lists are fixed above the bar, so they show at any height, with the same bands beside the arena.
- The copy and paste controls scroll clear of the bar, from the keyboard too, and keep out of the lists' bands.
- 0.5x and 2x hold through Restart, Play after the end and the next fight, also when picked after the end.

Stepping, pausing, toggling the lists and opening another recent fight while paused told the truth, so they are unchanged.

Tests: `src/game/app/replay-viewer-fit.dom.test.ts`, `src/game/app/replay-viewer.dom.test.ts`,
`tests/repo/size-options-narrow-css.test.ts` (the bar cap).

Not checked: browsers other than Chromium, windows under 360 px high, and a speed pressed while a replay is still loading
(it is ignored, like Pause and Step).
