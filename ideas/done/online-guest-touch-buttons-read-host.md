---
status: done
added: 2026-12-29
---

# Online guest's action bar buttons read the host's state

priority: HIGH
class: bug

## Goal
The transparent buttons over the action bar (`#arcade<Name>`, their accessible names) always read team 0, so an online guest heard the host's Super fill, Tag cooldown, Dash/Guard/Charge of the host's active hero and the host hero's Run name.

## Outcome
`watchTouch` and `touchStatus` take the local side; `online-arena.ts` passes it. Test: `src/game/app/online-arena.dom.test.ts`.
