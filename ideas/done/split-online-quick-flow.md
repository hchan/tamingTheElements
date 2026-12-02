---
status: done
added: 2026-12-02
---

# Split online-quick.ts (sim: no, size S)

## Problem

`src/game/app/online-quick.ts` was 490 lines: the QuickScreen class held the relay-event switch (`onEvent`, about 75 lines) and the arena start (`startArena`, about 55 lines) next to its state and lifecycle. Owner rule: keep files small.

## Proposed fix

Move `onEvent` and `startArena` unchanged (`this` becomes a `QuickHost` parameter) into `src/game/app/online-quick-flow.ts` as `handleQuickEvent` and `startQuickArena`. QuickScreen implements `QuickHost` (the shared fields lose `private`) and delegates. Public exports of online-quick.ts stay the same. No netcode behaviour change.

## Test

New `online-quick-flow.test.ts` drives `handleQuickEvent` with a fake host (stale events ignored, queue, peer away, result-ack disagree, gateway notice, closed). Existing online-quick tests pass unchanged. Mutation check: break one branch, the test fails.
