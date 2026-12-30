---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# A mouse click on an action box no longer lets go of the same key held on the keyboard

## Goal

Holding Guard (or another held action) on the keyboard and clicking its box sent a key-up on release, so the hero let go
while the key was still down.

## Files

- `src/game/app/touch-controls.ts`
- `src/game/app/touch-controls.dom.test.ts`

## Outcome

Confirmed by `src/game/app/touch-controls.dom.test.ts` (failed before the fix). The box now leaves a key up to the
keyboard while the player holds it there.

Not proven: no browser run. Not changed: tapping the key while the box is held with the mouse still lets go.
