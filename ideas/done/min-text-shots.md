---
status: done
added: 2026-12-02
sim: no
size: S
---
# min-text-shots: real-game checks for the 14 px text floor

## Problem
Four CSS branches raised small text to a 14 px floor (main-menu sub-labels, Online screen big-button sub-labels, the first-run hint in short landscape, the chat unread badge, count and note). Only repo CSS-text tests cover them; no spec renders these screens, so nobody has seen that the larger text still fits inside its button, clears the HUD or fits its badge.

## Proposed fix
One new spec `tests/e2e/min-text-shots.spec.ts`: shoot each screen into `.scratch/min-text-shots/` and assert computed font sizes (pseudo-elements via `getComputedStyle(el, '::after')`) are at least 14 px, that sub-labels stay inside their buttons, that the first-run hint at 900x500 overlaps no visible control, and that the closed chat dock badge fits its text.

## Test
`corepack pnpm e2e -- tests/e2e/min-text-shots.spec.ts --pc-fetch .scratch/min-text-shots`; the spec fails with main's CSS for the same files.
