---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# A Training toggle made the "Guard after hit" dummy drop its guard

## Goal

With the dummy on "Guard after hit" and already guarding, pressing Hitboxes, Input display or Infinite meter made it stop
guarding until it was hit again: the panel re-sends the dummy mode on every change and that wiped the dummy's memory.

## Files

- `src/game/app/training-setup.ts`
- `src/game/app/training-guard-memory.dom.test.ts`

## Outcome

The session hands the dummy only a new mode. Test: `src/game/app/training-guard-memory.dom.test.ts`.
