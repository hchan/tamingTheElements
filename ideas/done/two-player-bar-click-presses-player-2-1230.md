---
status: done
added: 2026-12-30
priority: high
size: small
sim: no
class: bug
---

# Clicking Player 1's action bar in a two-player fight works Player 2

## Goal

After a rebind, or with the fighting-game layout, the action bar's buttons must press what the running fight reads.

## Outcome

A click sent the saved key, so in a two-player fight Super sent O (Player 2's second attack), Dash sent L (Player 2's
right) and so on. It also sent a key saved by a second tab mid fight, which the fight does not read. In Versus the buttons
now press and name the fight's own keys. Test: `src/game/app/two-player-bar-keys.dom.test.ts`.

Not changed: World Tour and Online buttons still follow the saved keys, so a second tab's rebind mid fight can leave a
button there dead. No browser run.
