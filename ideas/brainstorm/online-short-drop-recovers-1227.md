---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---
# An Online fight survives a dropped connection for as long as the relay holds the player's place

## Goal

The relay keeps a dropped player's place for 10 seconds, but a link that is gone for about seven seconds already ends the fight
with no winner. A player who is back inside the relay's window should be able to carry on, with both sides still in agreement.

## Files

- `src/game/net/ws/close-failure.ts`

## Progress

- OPEN slice: measure where the seven seconds comes from, then close the gap.
