---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Play again pressed before the opponent reaches the result screen keeps the rematch

## Goal

The player whose device finishes first can press Play again at once and still meet the same opponent.

## Files

- `src/game/app/online-quick-rematch.ts`
- `src/game/app/online-quick-rematch.test.ts`
- `src/game/app/online-quick-rematch-early.dom.test.ts`
- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/net/ws/online-client.ts`
- `src/game/net/ws/result-poll.ts`
- `docs/ONLINE-CLIENT.md`

## Outcome

The offer was sent while the other RESULT was still missing, so the service refused it and the queue join that followed was answered
"busy". The offer now waits for the result to be answered, at most as long as an offer waits.
Test: `src/game/app/online-quick-rematch-early.dom.test.ts` (failed before the fix). Real relay rules over in-memory sockets only.

If the other result never arrives (a tab hidden at the knockout), the queue join is answered "busy": the screen then leaves the
old match and searches on a new socket, as Back would. The other player, if still not finished when the service's grace ends,
reads that the opponent left.
