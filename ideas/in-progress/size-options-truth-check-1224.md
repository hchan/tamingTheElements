---
status: in-progress
priority: medium
added: 2026-12-24
class: bug
sim: no
size: S
---

# size-options-truth-check-1224

Goal: check that a desktop player who changes Display Size, browser zoom or the window can still read and reach everything, and fix what is really broken. Desktop only.

Files: src/game/boot/presentation.ts, src/game/boot/presentation.dom.test.ts

Acceptance: each fix has a test that fails without it; layout cells are measured in a browser or marked unproven.

## Progress

- Fullscreen showed only the canvas: every DOM layer over the fight (pause dialog, fullscreen button, keys hint, join-in box, first-fight card, lesson card) was left out. Fix in `src/game/boot/presentation.ts`.
