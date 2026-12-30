---
status: done
added: 2026-12-30
priority: medium
class: bug
sim: no
---
# Ready Garrison mode buttons never turn green

With a team selected, Enter Battleground, Practice and Enter Portal looked like the not-ready ones apart from white text:
the id rule's `background: transparent` outranked the `.readyToEnter...` class rules (legacy fill: #007700).

## Outcome
The ready and ready-hover rules now name the button ids, so they win. Screenshot checked in the real game on the PC.
Test: `src/ui/screens/garrison-ready-css.dom.test.ts`.
