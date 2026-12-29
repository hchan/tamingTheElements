---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# The two-player pick screen lists the Cleanse, Run and Bench Heal keys

## Goal

"Keys for two players" left out Cleanse, Run Away / Run Towards and Bench Heal, so players could not see those keys,
including a spare key given to a Player 1 action.

## Outcome

No record of a deliberate choice was found: the list just never gained the three actions. All three work in a two-player
fight (table in [player-two-has-every-move-1227](player-two-has-every-move-1227.md); Bench Heal needs a partner, as Tag
does), so both players' lists now show them as Cleanse, Run and Bench Heal. Tests, seen failing first:
`src/ui/screens/arcade-versus-keys-sheet.dom.test.ts` and `src/game/app/arcade-versus-hint-mount.dom.test.ts`.

Looked at once on the PC at 1280x720 and 800x600 with the list open: it scrolls inside the picker with "More below"
showing, the page stays the size of the window and no row is clipped.

## Files

- `src/ui/screens/arcade-versus.ts`
- `src/ui/screens/arcade-versus-keys-sheet.dom.test.ts`
- `src/game/app/arcade-versus-hint-mount.dom.test.ts`
