---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Back from a fight's results returns to where the fight was started

## Goal

Check the browser's Back and Forward buttons, reload and bookmarked addresses around a fight.

## Files

- src/game/app/flow-screens.ts
- src/game/app/redirect-back.dom.test.ts

## Outcome

- After a Garrison fight, Back on the results showed the main menu, and a second Back then showed the Garrison: the spent
  `#loading` entry passed the player on to the menu. The results now take that entry over. Test:
  `src/game/app/redirect-back.dom.test.ts` (failed on the old code).
- Seen, not changed: a bookmarked `#defeat` says "You have been defeated..." with no fight behind it (no link leads there).
- Not proven: no real browser was run.

## Follow-up: #defeat

- The bookmarked `#defeat` noted above now goes to the main menu in place of itself. Test:
  `src/game/app/redirect-back.dom.test.ts` (the `#defeat` row failed on the old code).
