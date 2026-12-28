---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# The last banner of a watched or played match is drawn settled

## Goal

Watching a replay to its end leaves the final VICTORY or DEFEAT banner frozen part-way through its entrance: about
double size and half faded, because its scale-in and fade are counted in sim ticks and the match ends on that tick.
A live match shows the same frame until the result screen opens.

## Files

- `src/game/hud/round-announcer.ts`
- `src/game/hud/round-view.test.ts`
- `ideas/brainstorm/replays-hold-up-1228.md`
