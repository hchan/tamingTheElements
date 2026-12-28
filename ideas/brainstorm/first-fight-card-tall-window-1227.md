---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: visual
---
# The first-fight tips card stays above the action bar in a tall or narrow window

## Goal

The tips card a new player sees in the first fight is placed from the window's bottom edge, but the action bar is part of the
picture. When the window is taller than 16:9 (seen at 900x700) the picture has bands above and below, so the card sits over the
action bar while it shows. Place it from the picture instead, at every Display Size.

## Files

- `src/ui/styles/main/10-help-first-run.css`
- `src/game/app/arcade-keys-hint.ts`
- `src/game/app/arcade-keys-hint-layout.dom.test.ts`

## Progress

- OPEN slice: place the card from the picture, with a test and before and after pictures.
