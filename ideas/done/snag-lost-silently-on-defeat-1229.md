---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A Snagged hero vanished without a word when the fight was not won

## Goal

A Snag only keeps a hero when the fight is won. In a three-on-three, a player could Snag an opponent, then lose or draw: the results screen said nothing about it and the Garrison did not have the hero.

## Outcome

The results screen now says "Snagged X, but the fight was not won, so it did not join your Garrison." The rules are unchanged and nothing is saved. Test: `src/game/app/flow-results.dom.test.ts`. No real-game screenshot was taken.
