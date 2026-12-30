---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A mashed attack key does not Rematch from the Versus result card

## Goal

The result card appears by itself with Rematch focused. Space and Enter are Player 1's attack keys, so a press still being
mashed at the knockout restarted the fight before either player read the result (World Tour already waits, see
`tour-stage-card-mashed-press-1229.md`).

## Files

- `src/game/app/arcade-versus.ts`
- `src/game/app/arcade-versus-result-settle.dom.test.ts`

## Outcome

Confirmed by `src/game/app/arcade-versus-result-settle.dom.test.ts` (Enter and Space), which failed before the fix. Rematch
ignores Enter, Space, A and B until they have rested half a second.

Not proven: no browser run and no real gamepad.
