---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---
# Leaving Versus and Settings midway

Starting the Board from Versus did two things wrong while its code was still downloading. The page was blank, with the focus on
the body and no Back link (a Versus fight says "Loading..." and offers one). And a player who left in that time still got a Board
game built on the screen they had left, hidden and then destroyed, after its saved game had been read (an unreadable one could
raise its notice on the next screen).

## Files
- `src/game/app/board-open.ts`
- `src/game/app/board-open.dom.test.ts`

## Outcome
The Board shows the "Loading..." heading, which takes the focus and gets the usual Back link and Escape, and a screen left while
it loaded gets no game and reads no save. Tests: `src/game/app/board-open.dom.test.ts` ("starts no game, and reads no saved
game, ..." and "says it is loading, ...").

Checked and left alone: a Versus fight left while its code or pictures load; the versus montage; the pause between the last blow
and the results (pause cannot open there, a late result is ignored); two presses of Fight, Rematch, a join-in tile or a recent
replay; the replay viewer left while it loads; the import and new-save questions closed by Back; volumes, game speed and damage
numbers, which write at once and are read when a fight starts. The pause screen has no link to Settings.

Not checked in a browser.
