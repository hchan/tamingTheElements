---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# A Dvorak friend can join in a browser with no layout map

## Goal

Without `navigator.keyboard.getLayoutMap` the join prompt names J. On Dvorak J is typed by Player 1's Snag key, so the press is
refused; the prompt must then name a letter that joins.

## Files

- src/game/app/join-in-screen.ts
- src/game/app/join-in-unlearnt-layout.dom.test.ts

## Outcome

The join letter was chosen once, when the offer mounted. It is now chosen again on each key press while the prompt is up, after
the press has taught the layout. Test: `src/game/app/join-in-unlearnt-layout.dom.test.ts` (failed on the old code). No
real-browser run.
