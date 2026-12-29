---
status: done
added: 2026-12-29
priority: medium
class: bug
---
# Pause screen lists the keys

## Problem
Mid-fight a player could not look up their keys: the pause screen had none and offers no way into Help, although [keys-hint-smallest-compact](keys-hint-smallest-compact.md) left the full list to it.

## Outcome
The pause dialog shows the fight's key list beside its buttons: the Help page's rows with the bindings in force, cut down to what the current heroes have (one column per player in a two-player fight, a gamepad column once a pad is in use). The Bonus Stage pause has no list. Screenshot (two-player 3v3, 1280x720): `docs/qa/pause-key-list-1229.png`. Test: `src/game/app/pause-keys.dom.test.ts`.
