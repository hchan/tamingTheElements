---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# The World Tour stage card names Cleanse

## Goal

The Controls row on the first World Tour stage card replaces the in-fight "First blood" card. The in-fight card (tall window) names the Cleanse key; the row did not, so a Tour-first player was never told about a button on their bar.

## Files

`src/game/app/tour-controls.ts`, `src/game/app/pad-hints.ts`.

## Outcome

Both the keyboard and the gamepad rows have a Cleanse chip with the bound key. Test: `src/game/app/tour-controls.test.ts`.
