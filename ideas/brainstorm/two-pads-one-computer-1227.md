---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---

# Two friends with gamepads can play each other on one computer

## Goal

Close three gaps: the two-player controls hint lists keyboard keys to a player on a pad; a second player cannot join a fight by pad; Run is bound to the Home button, which many systems keep.

## Files

- `src/game/app/arcade-versus.ts`
- `src/game/app/arcade-keys-hint.ts`
- `src/game/app/arcade-keys-hint-pad.dom.test.ts`
- `src/game/app/pad-hints.ts`
- `src/game/app/join-in-screen.ts`
- `src/game/app/join-in-pad.ts`
- `src/game/app/join-in-pad.dom.test.ts`
- `src/game/platform/input/pad-join.ts`
- `src/game/platform/battle-window-events.ts`
- `src/game/scenes/arena-input.ts`
- `src/ui/screens/pick-input.ts`

## Progress

- 2026-12-27: filed.
- 2026-12-27: controls hint follows each player's device; a friend can join with Start on a free pad, picks and keeps that pad.

## Outcome

Not done.
