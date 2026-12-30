---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# A Training drill chosen while the fight loads applies to that fight

## Goal

Pressing "Next drill" before the Training fight had downloaded showed the drill on the panel, but the fight then started
without the drill's forced hit stun (Standing 5-hit).

## Files

- `src/game/app/training.ts`
- `src/game/app/training-drill-while-loading.dom.test.ts`

## Outcome (2026-12-29)

Fixed: the drill's forced hit stun is now handed to the fight with the other panel choices once loading ends. Test (failed
before the fix): `src/game/app/training-drill-while-loading.dom.test.ts`. Not checked in a browser.
