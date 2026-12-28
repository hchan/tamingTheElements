---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# A part of the game that failed to load late once is asked for again

## Goal

A brief network failure while a part of the game loads late must not leave a dead control, a blank screen or a part missing without a word.

## Files

- `src/ui/dom.ts`
- `src/ui/screens/menu-showcase.ts`
- `src/ui/screens/key-bindings.ts`
- `src/game/platform/retry-load.ts`
- `src/game/scenes/arena-lazy-views.ts`
- `src/game/app/battle-sound.ts`
- `src/game/app/training.ts`
- `src/game/audio/sfx.ts`
- `src/game/audio/sample-sfx.ts`

## Progress

- Filed after reading every late load in `src/ui` and `src/game` (not online, not net).
