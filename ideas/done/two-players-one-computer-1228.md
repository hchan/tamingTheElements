---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Two people on one computer are each named as themselves and keep no ready mark they cannot see the point of

Walk a whole local two-player Versus session (teams, both key sets, Ready, rounds, pause, result, Rematch, back to the form,
Computer and back) and fix what treats a player as the computer or a spectator.

## Files

- `src/game/app/join-in-keys.ts` (new), `src/game/app/join-in-screen.ts`, `src/game/input/keyboard-agent.ts`
- `src/ui/screens/roster-view.ts`
- `src/game/app/first-run-hint.ts`
- Tests: `src/game/app/join-in-keys.dom.test.ts`, `src/ui/screens/roster-side-words.dom.test.ts`,
  `src/game/app/first-run-hint-two-players.dom.test.ts`

## Outcome

Four faults a player can reach, each with a test seen to fail first.

- A friend joining during a Versus 1v1 fight or on its results: Player 1's Space or Enter (and Player 1's pad on the results)
  picked the friend's hero. It no longer does, and a friend at the keyboard moves and picks with keys Player 1 has not bound,
  named in the box (`src/game/app/join-in-keys.dom.test.ts`). This also closes the join-in finding of
  `fight-focus-join-in-and-training-tab-1228`.
- A Ready given under one "Who plays" setting stayed under the other: it locked "Your" team against the computer, or
  left Player 2 ready so one press started the fight (`src/ui/screens/roster-side-words.dom.test.ts`).
- A repeated hero was "already on your team" with two players; it now names Player 1 or Player 2 (same test file).
- The first fight card listed Player 1's controls without saying whose (`src/game/app/first-run-hint-two-players.dom.test.ts`).

Not checked in a browser: the width of the join box title and of the card line, real gamepads, and Space in Firefox.
