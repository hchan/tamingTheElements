---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
---
# Resizing the window or going full screen in the middle of a fight keeps the picture and controls right

## Goal

Find out whether a fight stays playable and correctly drawn when the player resizes the window, enters or leaves full screen,
changes Display Size from the pause menu, or changes browser zoom during the fight. Window sizes set before a fight are already
covered. Fix faults a player would notice. A clean result is valid.

## Files

- `src/game/boot/viewport.ts`
- `src/game/boot/presentation.ts`
- `tests/e2e/responsive.spec.ts`

## Progress

- OPEN slice: measure in a real fight on the PC, then fix what a player would notice.
