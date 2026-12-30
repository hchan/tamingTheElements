---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---
# The stick deadzone set in Settings holds on the Board and on the right stick

## Goal

A player who raises the stick deadzone to quiet a worn stick still saw the Board cursor move by itself (fixed 0.5), and in a
fight the right stick still called the assist (fixed 0.4) or turned Tag into Tag 2 (fixed 0.5).

## Files

- `src/game/app/board-cursor.ts`
- `src/game/input/assist-flick.ts`
- `src/game/input/keyboard-agent.ts`
- `src/game/app/board-pad-poll.test.ts`
- `src/game/input/pad-tag2.test.ts`

## Outcome

Each threshold is now the wider of its old value and the chosen deadzone, so the default and lower settings behave as before.
Tests, each failing before the fix: `src/game/app/board-pad-poll.test.ts` and `src/game/input/pad-tag2.test.ts`.
Not run in a browser and not tried with a real gamepad.
