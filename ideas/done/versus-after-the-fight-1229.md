---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# After a Versus fight: the computer card's HP, the idle replay buttons and the results page

## Goal

Walk what a player does after a Versus fight (results, rematch, change fighters, main menu, replays) and fix the faults a
player would notice.

## Files

- `src/ui/screens/roster-render.ts`
- `src/ui/screens/arcade-versus-roster.dom.test.ts`
- `src/game/app/replay-viewer.ts`
- `src/game/app/replay-viewer.dom.test.ts`
- `src/ui/styles/match-end.css`
- `tests/e2e/match-end.spec.ts`

## Outcome

Fixed: in a tag team fight the computer's card in the Versus picker showed its hero's 1v1 HP (Pax "HP 742" on the card,
"Life 456/456" in the 3v3 fight). Both sides now use the team size. Test:
`src/ui/screens/arcade-versus-roster.dom.test.ts`.

Fixed: with no replay open, Restart, Pause, Play, 0.5x, 1x, 2x and Step did nothing and said nothing. They now say "Open a
replay first.". Test: `src/game/app/replay-viewer.dom.test.ts`.

Fixed: the Versus results with "Download replay" scrolled at 1280x720, because the empty download status line kept a row
under the buttons. Test: `tests/e2e/match-end.spec.ts` (long gate: it needs a recorded match).

Checked in a live two-player fight at 1280x720 and 1920x1080: Escape opens the pause screen, and Player 2 can give up with
the mouse and with the keyboard (Tab, Enter, Enter). The results, Rematch, Change fighters and Main Menu all work.

Seen, not changed:

- The Recent list names no heroes, so two replays of equal length read the same.
- With a replay open, the paste and copy row is below the fold at 1280x720 (intended, see `replay-share.css`).
- Play and Step do nothing after "Replay finished"; the status line says it has finished and Restart works.

Not checked: draw and time-over results, a failed download, pad input.
