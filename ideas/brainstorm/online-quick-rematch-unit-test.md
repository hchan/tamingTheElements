---
status: idea
added: 2026-11-30
---

# Unit test online quick rematch

## Problem

- Online matches offer a quick rematch: the match-end screen has a Rematch action (`onRematch` in `src/ui/screens/arcade-versus.ts`) and the launch config bumps a match number on the link (`src/game/scenes/launch.ts`).
- The state logic (both sides ask, the number bumps, same seed rules, one side declines) is only exercised by browser specs.
- Browser runs go through the PC router and are slow, so a regression in the rematch handshake is found late.
- Nothing in `src/core` or `src/game/net` unit tests pins who may start a rematch or what happens on a decline or a drop.

## Proposed fix

- Find the pure part of the rematch flow (request, accept, decline, match number bump) in `src/game/net` or `src/core/net` and, if it is tangled with Phaser, extract it as a small function without changing behaviour.
- Cover it with a Vitest unit test that drives it with fake link messages.
- Do not touch the wire format or `src/core` sim state; if a change there is needed, stop and report.

## Test

- Both sides request: the match number bumps by one on both.
- One side declines or disconnects: no new match starts, the screen returns to the menu path.
- A duplicate request is ignored.
- The test fails if the bump is removed.
