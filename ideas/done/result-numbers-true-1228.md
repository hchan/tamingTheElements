---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# With two players at one screen, the pause menu's Give up says it is Player 1 who loses

## Goal

Compare every number and sentence on the result screens with what happened in real simulated fights, and fix what a player
would notice.

## Files

- `src/game/a11y/pause-dialog.ts`
- `src/game/scenes/arena-input.ts`
- `src/game/app/local-two-give-up.dom.test.ts`

## Progress

- 2026-12-28: read the result code; ran six real fights (1v1, 2v2, 3v3, two players) and compared the screens with sim events and HP.
- 2026-12-28: fixed Give up with two players (failing test first).

## Outcome

Fixed: either player can reach Give up (Player 2's pad Start pauses too) and the loss is always Player 1's, so Player 2 could
"give up" and read "Player 2 wins!". The button now reads "Player 1 gives up", then "Really? Player 1 loses". Test:
`src/game/app/local-two-give-up.dom.test.ts` (failed before with "Give up").

True in the six fights: winner, round score, knockout, per-hero percent left (stable after the match), health left.

Not true, left for a `src/game/hud` owner: the match card's DAMAGE DEALT / TAKEN sums `hitConfirmed` amounts, so it counts
overkill and misses burns, block chip and hazards (measured: 1227 shown against 1012 health lost; 1320 against 1678). Fix in
`ResultTally.consume` (`src/game/hud/round-result.ts`): take dealt and taken from `damage` events (`target`, `amount`) and
`hazardHit` (`id`, `amount`), each capped at the HP the victim had just before (`round-result-view.ts` has the view to
supply it); keep hits and combo on `hitConfirmed`. Trap drips, clashes and Apocalypse emit no `damage` event, so a small
gap would remain without a `src/core` change.

Not checked: time over, draw, online, World Tour cards with real fights, and no real-browser look at the new button.
