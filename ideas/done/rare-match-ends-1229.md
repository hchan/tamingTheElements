---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Rare ends of a match: time over, a draw, a failed download, an old Board save

## Goal

Check the ends of a match nobody has walked (time over, a draw after sudden death, a refused replay download) and a saved
Board game whose hero has since had less maximum life; fix player-visible faults.

## Outcome

Two faults fixed.

- A saved Board game was rejected whole when a piece had more life than its hero's present maximum. That piece is now cut to
  the maximum. Life below 1, not a whole number, or above 150 (the highest maximum a board hero has had) still rejects the
  save. `src/game/app/board-run.test.ts`
- The round card added up life points over a team, while time over compares each hero's share of their own maximum, so in a
  team match the loser could show more health left than the winner. The card now follows the time-over score; one against
  one shows the same numbers as before. `src/game/hud/round-result.test.ts`

No fault found:

- Time over, two players (2v2, PC browser at 1280x720 and 1920x1080): round card, win mark, match card and screen reader line.
- Full draw through sudden death, two players: "DRAW / TIME OVER" cards, the sudden death banner, results "NO WINNER /
  DRAW / Rounds 3-3" with every button inside the window, keyboard on Rematch, and the screen reader lines.
- World Tour draw (code and tests only): the result says a draw counts as a defeat, and a continue is spent only on
  Continue. `src/game/app/tour-losing-1228.dom.test.ts`
- Refused download and retry (tests only): `src/ui/screens/arcade-versus-results.dom.test.ts`

Not seen in a browser: the failed download message (the temporary spec broke before that step), a time over against the
computer, and World Tour.

Found, not changed (no sim edits here):

- Sudden death floors each hero's life to whole points (`src/core/sim/systems/arcade/round.ts:122`) and time over compares
  the floored share (`src/core/sim/systems/arcade/round.ts:51`), so a hero whose maximum is not a multiple of 10 starts
  with a smaller share and loses an untouched sudden death on time.
- Stage hazard damage is counted in the other player's "DAMAGE DEALT" on the round card.
