---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---

# A player holding only a gamepad can play the whole game from menu to result

## Goal

Play one continuous session in the real built game with a scripted gamepad and no keyboard or mouse after load, and fix faults a player would notice.

## Files

- `src/game/app/pad-hints.ts` (new)
- `src/game/app/first-run-hint.ts`
- `src/game/app/tour-cards.ts`
- `src/game/app/pad-first-run.dom.test.ts` (new)
- `src/game/cinematics/pad.ts` (new)
- `src/game/scenes/Cinematic.ts`
- `src/game/scenes/cinematic-pad.dom.test.ts` (new)

## Progress

- 2026-12-27: idea filed, temporary browser spec to follow.
- 2026-12-27: fixed the keyboard-key hints a gamepad player saw, and the story pages that A could not turn.

## Outcome

Not done yet.
