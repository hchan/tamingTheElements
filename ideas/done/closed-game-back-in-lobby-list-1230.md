---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# My own cancelled online game is listed again with a Join button

## Goal

A game I closed is never offered back to me.

## Outcome

The client hid only the last closed code. Host, wait for a list, Cancel, Host, Cancel before the next poll showed the
first game again under my own name, and Join said it was gone. Closing a game now also drops its row. Test:
`src/game/app/online-lobby-own-row.dom.test.ts`.

A list reply still in flight across two closures can still carry the older row until the next poll. No browser run.
