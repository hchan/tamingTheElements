---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Practice lessons finish only when the player does what they ask

## Goal

Practice lesson 9 can finish after 2 to 6 idle minutes, because the stage changes under the hero without any press. A new player
who reads first sees a lesson tick itself off. Fix it, and check that no other lesson can finish, or get stuck, without the
player's own action.

## Files

- `src/game/app/tutorial-avoid.ts`
- `src/game/app/tutorial-pad.ts`
- `src/game/app/tutorial-setup.ts`
- `src/game/app/tutorial-steps.ts`
- `src/game/app/tutorial.ts`

## Acceptance

- A test plays each lesson with no input for ten minutes of ticks: none finishes. It fails on lesson 9 before the fix.
- Each lesson still finishes when the player does what it asks.
