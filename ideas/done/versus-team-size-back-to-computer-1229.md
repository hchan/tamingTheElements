---
status: done
added: 2026-12-29
priority: medium
sim: no
class: bug
---
# Two players' 3v3 default does not stay on the computer fight

Choosing "Two players, same screen" on Versus sets the Team to 3v3. Going back to "Computer" kept 3v3, so a player who
had chosen 1v1 or 2v2 started a 3v3 fight.

## Outcome

The picker remembers the computer fight's size while two players are chosen (also across leaving the screen) and puts it
back. A size chosen while two players are on stays. Test: `src/game/app/picker-keeps-choices.dom.test.ts`.
