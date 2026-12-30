---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Back from another site no longer shows a dead Online screen

## Goal

`pagehide` closes the Online sockets and gives up a running fight. If the browser then showed the same page again from its
cache (Back), the screen kept its old content: mid-fight the arena stayed up, the hero pick still offered Ready on a closed
connection, and a search ended in "The online service closed the connection".

## Files

- `src/game/app/online-quick.ts`
- `src/game/app/online-back-restore.dom.test.ts`

## Outcome

A `pageshow` with `persisted` set rebuilds the screen as a fresh load would: the arena goes, the left-page line shows and the
loss owed for the left fight is recorded. Test: `src/game/app/online-back-restore.dom.test.ts` (3 of 4 cases failed before).
The events are sent by the test; no real browser cache run.
