---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: bug
---
# A Tag press on a knocked-out partner says that partner is knocked out

## Goal

In 3v3 with one partner down, pressing the Tag box of the knocked-out partner must not say there is no partner to tag in,
since the other one can still come in.

## Outcome

The line now reads "Can't swap: that partner is knocked out". Test seen failing on the old code:
`src/game/scenes/swap-downed-pick.dom.test.ts`. No browser run.
