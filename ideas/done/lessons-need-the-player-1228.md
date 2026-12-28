---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# The two terrain patch lessons in practice wait until the player has walked

## Goal

Practice lesson 9 can finish after 2 to 6 idle minutes, because the stage changes under the hero without any press. A new player
who reads first sees a lesson tick itself off. Fix it, and check that no other lesson can finish, or get stuck, without the
player's own action.

## Files

- `src/game/app/tutorial-finishable-sim.dom.test.ts`
- `src/game/app/tutorial-saved.dom.test.ts`
- `src/game/app/tutorial-setup.ts`
- `src/game/app/tutorial-sim-testkit.ts`
- `src/game/app/tutorial-steps.test.ts`
- `src/game/app/tutorial-steps.ts`
- `src/game/app/tutorial.ts`
- `tests/e2e-removed-assertions.json`
- `tests/e2e/tutorial.spec.ts`

## Acceptance

- A test plays each lesson with no input for ten minutes of ticks: none finishes. It fails on lesson 9 before the fix.
- Each lesson still finishes when the player does what it asks.

## Outcome

- Lessons 9 (water patch) and 10 (air patch) finish only when the hero is on a patch and the player has moved or dashed in that
  lesson. Before, a patch that appeared under an idle hero ticked them off.
- Test: `src/game/app/tutorial-finishable-sim.dom.test.ts` plays each of the 11 lessons for ten minutes with no press. On the old
  rule lessons 9 and 10 failed; now none finishes. The same file still finishes every lesson when the player does what it asks.
