---
status: done
added: 2026-12-29
priority: medium
class: bug
size: small
sim: no
---
# Online forgets the hero picks
## Goal
The Versus and World Tour pickers come back as they were left; the Online screen did not.
## Problem
Choose three heroes on Online, leave the screen (Back, a menu) and return: the three were the usual Sindarosa, Pax and Curomo
again, so the next match could be fought with heroes the player had not chosen. Between rematches on one screen they were kept.
## Files
`src/game/app/online-quick-view.ts`, `src/ui/screens/kept-pick.ts`.
## Outcome
The three are kept for as long as the tab lives, as on the other pickers. Test (failed before the fix):
`src/game/app/online-quick-keeps-picks.dom.test.ts`. No browser run.
