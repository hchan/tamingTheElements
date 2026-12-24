---
status: done
priority: medium
added: 2026-12-24
sim: no
size: S
---

# board-help-section-1224

Goal: Help explains the Board, which is about to be open to every player on Versus. Today Help says nothing about it. Cover moving and reach, what a contest is and what the winner keeps, how heroes heal, power points, and the ways a game ends. Take every number from the board code, not from the design doc.

Files: the Help screen and its content module and tests; not `src/game/scenes/Board.ts` or `src/game/app/board-*`.

Test: a unit or dom test that Help has the Board section and that its numbers come from the board constants; it fails on main.

Acceptance: short, plain copy with no mode words; keyboard reachable like the other Help sections; real-game screenshot.

## Outcome

Help has a closed "The Board" section with its own Jump to chip (`src/ui/screens/help-board.ts`, loaded as its own chunk): switching
it on, moving, contests, healing and power points, every way a game ends and the controls. Board size, team size, reach range, rounds
per contest, power point count, Nexus turns and the round limit come from core. The ring heal, the winner's health cost, the power
point reach bonus and heal percent are not exported, so the copy states them without figures. Test:
`src/ui/screens/help-board.dom.test.ts` (failed on the old source with "Help has no Board section"). The 1280x720 screenshot was taken
on the PC with a throwaway spec; the seventh chip now sits in the middle column.
The copy describes the Board as `board-menu-go-live-1224` ships it: no hero picks needed, Escape drops a pick before it leaves and
the game is kept, giving up asks first, the D-pad moves and a result card ends the game. Merge this only after that work lands; the
controls lines were written from the coordinator's description and are not checked against code.
