---
status: idea
added: 2026-12-24
priority: low
size: S
sim: no
---

# First visit leftovers

Seen on the first-visit walk (`first-visit-truth-check-1224`), not fixed there. None is a proven fault.

1. A lesson left halfway restarts at lesson 1 and nothing says so. Escape leaves (by intent), so a player who meant to pause loses
   the progress. Resuming needs saved progress.
2. The main menu does not point a new player to Practice; it is behind Help ("Start here" chip).
3. World Tour defeat with no continues left: the only live button reads "Give up" although the tour is already over
   (`lostCard`, `src/game/app/tour-cards.ts`; the disabled Continue is tested intent). "See results" may read better.
4. World Tour "Give up" with continues left ends the run at once, with no second press (the pause menu's Give up asks twice).
5. After a Tour win the next stage card carries no "you won" words. Check a picture of the arena's match end before acting.
6. The first-run card is about 60 words for 2.5 s and then never returns. Deliberate after the "card covers the arena" reports.
7. Replay Viewer: the control bar floats over the bottom of the arena (stated intent in `02-menu-controls.css`). Check a picture
   for how much of a grounded fighter it hides.
