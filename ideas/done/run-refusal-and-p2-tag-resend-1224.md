---
status: done
priority: medium
added: 2026-12-24
sim: no
class: bug
size: S
---

# run-refusal-and-p2-tag-resend-1224

Goal: two input bugs. A refused Run press says nothing on keyboard or gamepad (the agent never passes `Cmd.run` to `onAction`). Player 2's Tag pressed during a hit-stop is lost in local two-player (their agent has no `clock`, so the press is not sent again).

Files: `src/game/input/keyboard-agent.ts`, `src/game/scenes/arena-input.ts`, `src/game/scenes/arena-logic.ts`, `src/game/scenes/swap-feedback.ts`.

Test: real-sim unit tests that fail without each fix.

Acceptance: a refused Run press gives one line (key, Tab, pad), an accepted one none; Player 2's Tag during a hit-stop tags, once.

## Outcome

- A refused Run press (key, bare Tab, pad) now gets one line: stunned, rooted or the seconds left. A press that still starts
  the run gets none, including one made just before the hero is ready (the sim holds it for 8 ticks, plus the online input
  delay). Tests: `src/game/scenes/run-refusal.dom.test.ts` (real sim).
- Player 2's Tag pressed during a hit-stop is sent again until the game clock moves, and tags once. Test:
  `src/game/scenes/p2-tag-hit-stop.dom.test.ts` (real sim).
- Local Player 2 also had no `onSwap`, and only the Trap line, while magic is off (the live setting), so a refused Tag, Run
  and the rest were silent. They now get their lines as Player 1 does. Tests: `src/game/scenes/arena-input.test.ts`,
  `src/game/scenes/swap-feedback.dom.test.ts`.

Silent still: a refused Run pressed during a hit-stop (as other non-Trap presses). Left alone: Player 2 has no `assist`
(the flag is off, and Player 2's Charge key is the assist key G).
