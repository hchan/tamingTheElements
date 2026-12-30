---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Replay Viewer: Ctrl-M does not mute

## Goal

Ctrl-M mutes and unmutes while a replay plays, as it does in a fight.

## Files

- `src/game/scenes/replay-mute.ts`
- `src/game/scenes/Arena.ts`

## Outcome

The Arena mounted its keyboard only for live play, so a replay had no Ctrl-M. It now listens for it alone, and the choice is
saved as in a fight.

Test: `src/game/scenes/replay-mute.dom.test.ts`.
