---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# The computer now gives up only in a fight it cannot afford to lose, and team fights list every hero afterwards

## Goal

The computer may give up a hopeless fight against the player. It did so in two places where it should not: while it was one
round up (the player got "Victory!" with no round won), and after it had already been knocked out (the result screen then lost
the round score, the saved replay and the knockout picture). Giving up, by either side, also left a 2v2 or 3v3 result screen
naming only the two lead heroes.

## Files

- `src/game/app/ai-concede-reading.ts`
- `src/game/app/arcade-setup.ts`
- `src/game/app/ai-concede-match.test.ts`
- `src/game/app/ai-concede-reading.test.ts`
- `src/game/app/ai-concede.test.ts`
- `ideas/done/computer-gives-up-at-the-right-time-1228.md`

## Outcome

- The computer gives up only while a fight is running and only when the player is one round from winning (or in sudden death).
- Give up and the computer giving up now carry every hero of a team fight to the result screen.
- Pinned on real matches by `src/game/app/ai-concede-match.test.ts` (five cases fail without the change).
