---
status: done
added: 2026-12-27
priority: medium
class: bug
---
# The aiming help says to hold a diagonal

The Help screen, the first-fight hint and the main attack's description told players to "hold a direction to aim". A hero always
faces the foe, and only a held diagonal overrides that; the four straight directions do not aim.

## Outcome

The three texts now say "hold a diagonal to aim". No change to the game rule. Test: `src/ui/screens/aim-help-text.dom.test.ts`
(fails on the old wording).
