---
status: done
added: 2026-12-01
---

# split-event-fx-test

## Problem

`src/game/fx/event-fx.test.ts` was 494 lines (cap 500).

## Proposed fix

Move the Arcade and feedback-coverage describe blocks into `event-fx-arcade.test.ts`; the shared fixtures (`dmg`, `confirmed`, `stop`, `recorder`, `arcadeFx`) move to `event-fx-test-helpers.ts`.

## Findings

Done: 48 tests before and after; event-fx.test.ts 308 lines, event-fx-arcade.test.ts 152, helpers 43.
