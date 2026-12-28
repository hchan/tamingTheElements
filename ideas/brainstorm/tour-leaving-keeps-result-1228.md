---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A World Tour defeat and the last Bonus Stage are kept when the player leaves early

## Goal

Two gaps when a player leaves (Back, Quit to menu, reload or tab close) at an awkward moment:

1. Between the knockout that loses a fight and the result card, the defeat is forgotten, so it can be dodged.
2. The Bonus Stage after the ninth win is lost for good if the player leaves before it ends.

## Files

- `src/game/app/tour.ts`
- `src/game/app/tour-model.ts`
- `src/game/app/tour-cards.ts`
- `src/game/app/tour-bonus-leave.dom.test.ts`

## Progress

- 2026-12-28: filed. Both confirmed by reading the code.

## Outcome

Not done yet.
