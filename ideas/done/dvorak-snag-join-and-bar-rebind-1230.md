---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# Dvorak Snag opens the join-in picker; a second-tab rebind kills action bar buttons

## Goal

Dvorak types J on the physical C key, Player 1's default Snag key, so Snag also opened the friend's hero picker. World Tour
and Online action bar buttons read the saved keys, while the fight keeps the keys it started with.

## Outcome

A key Player 1 has bound never joins, and once the layout is known the prompt names a letter Player 1 does not press. Action
bar buttons keep the keys saved when they were made. Tests: `src/game/app/join-in-other-layout.dom.test.ts` and
`src/game/app/fight-bar-rebind.dom.test.ts`.

Not covered: where the browser gives no layout map, the first Dvorak fight still says J until a key press has taught the layout.
