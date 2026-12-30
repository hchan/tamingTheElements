---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Arrow keys on a hero tile move the cursor instead of scrolling the page

## Goal

On the Versus and World Tour hero pickers, the arrow keys (which move a hero in a fight) did nothing to the cursor on a focused hero tile and the browser scrolled instead.

## Outcome

On a hero tile the arrows now move Player 1's cursor, as WASD does; elsewhere they keep their own meaning. Fixed in
`src/ui/screens/pick-input.ts`. Test: `src/ui/screens/pick-input-arrows.dom.test.ts` (failed first). Not checked in a browser.
