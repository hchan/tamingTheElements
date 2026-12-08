---
status: done
added: 2026-12-02
sim: no
size: S
---

# Link the game speed hint to its fieldset with aria-describedby

## Problem
In `src/ui/screens/settings-speed.ts` the hint "Faster battles for solo play. Online matches always use Normal." is a plain div. Screen readers do not announce it with the `#gameSpeedGroup` fieldset, unlike the checkbox hints in `settings.ts`, which use `aria-describedby` with a `-hint` id.

## Proposed fix
Give the hint the id `gameSpeedGroup-hint` and set `aria-describedby` on the fieldset to that id. No visual change.

## Test
New dom case in `src/ui/screens/settings-speed.dom.test.ts`: the fieldset's `aria-describedby` resolves to an element containing "Online matches always use Normal". It fails before the change.
